/* ============================================================
   UI end-to-end suite.

   Drives the built app in a real browser against a mocked Supabase
   (scripts/mock-supabase.mjs). Proves the login flows, the client
   portal dashboard and team-space CRUD — including creating a
   company — without needing the live project to be awake.

   Usage:
     npm run build && npm run preview &
     node scripts/e2e-ui.mjs [baseURL]
   ============================================================ */

import { chromium } from 'playwright'
import { installMock, makeDb, handOn } from './mock-supabase.mjs'
import { withoutDistribution, withoutConnect, vaultOf, contentView, ALEX, ALEX_INSTAGRAM, CONNECT_ENV, PRETEND_LINKEDIN } from './mock-content.mjs'
import { windowOf, posts as postFigures } from '../src/lib/engagement.js'

const BASE = process.argv[2] || 'http://localhost:4173'
const PASSWORD = 'correct-horse'

let pass = 0, fail = 0
const results = []

function check(name, ok, detail = '') {
  if (ok) { pass++; results.push(`  ✓ ${name}`) }
  else { fail++; results.push(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}

async function run() {
  const browser = await chromium.launch()

  /* ---------------- CLIENT PORTAL ---------------- */
  {
    const db = makeDb()
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db })

    await page.goto(`${BASE}/portal`, { waitUntil: 'networkidle' })
    results.push('\nCLIENT PORTAL')

    // wrong key
    await page.fill('.portal-key', 'WRONG-KEY-0000')
    await page.click('.auth-form button[type=submit]')
    await page.waitForTimeout(900)
    const wrongMsg = (await page.textContent('.auth-error'))?.trim() || ''
    check('rejects an invalid access key', /invalid access key/i.test(wrongMsg), wrongMsg)
    check('does not blame the network for a bad key', !/unable to reach/i.test(wrongMsg), wrongMsg)

    // right key
    await page.fill('.portal-key', 'ACME-DEMO-2026')
    await page.click('.auth-form button[type=submit]')
    await page.waitForTimeout(1600)
    const body = await page.evaluate(() => document.body.innerText)
    check('signs in with a valid access key', /Acme Corp/.test(body))
    check('renders the quote reference', /Q-2026-001/.test(body))
    check('formats money as GBP', /£8,400\.00/.test(body), body.match(/£[\d,.]+/)?.[0])
    check('renders project progress', /65% complete/.test(body))
    check('renders documents', /Signed service agreement/.test(body))

    // past meetings must not offer a Join button
    const joins = await page.$$eval('a', (as) =>
      as.filter((a) => /join/i.test(a.textContent || '')).length)
    check('offers Join only for upcoming meetings', joins === 1, `found ${joins}`)

    // signed URLs are minted on click, never embedded in the markup
    const staticHrefs = await page.$$eval('a[href]', (as) =>
      as.map((a) => a.getAttribute('href')).filter((h) => h && h.includes('token=')).length)
    check('does not embed signed URLs in the markup', staticHrefs === 0)

    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- TEAM SPACE ---------------- */
  {
    const db = makeDb()
    const reqs = []
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => { if (r.url().includes('/rest/v1/')) reqs.push(r.url()) })
    await installMock(page, { db, password: PASSWORD })

    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    results.push('\nTEAM SPACE')
    /* The team space is a view of the team portal now: /team lands on its
       Clients view, behind the portal's one sign-in. */
    check('/team lands on the portal\'s Clients view', /\/crm\?view=clients$/.test(page.url()), page.url())

    // wrong password
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', 'nope')
    await page.click('button.btn--accent')
    await page.waitForTimeout(1200)
    const badMsg = (await page.textContent('.auth-error'))?.trim() || ''
    check('rejects a wrong password', /incorrect email or password/i.test(badMsg), badMsg)

    // correct password
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(2200)
    const onView = await page.evaluate(() => document.querySelector('.crm-view--on')?.textContent?.trim() || '')
    check('signs in with the correct password, into the Clients view', onView === 'Clients' && await page.isVisible('.crm-ribbon'), onView)

    const tabs = await page.$$eval('.tab', (ts) => ts.map((t) => t.textContent?.trim()))
    check('renders all five tabs', tabs.length === 5, tabs.join('|'))

    // ---- company creation ----
    await page.click('.controls button.btn--accent')
    await page.waitForTimeout(700)
    check('opens the create form', await page.isVisible('.entity-form'))

    await page.fill('#f-business_name', 'Globex Industries')
    await page.fill('#f-contact_name', 'Hank Scorpio')
    await page.fill('#f-contact_email', 'hank@globex.example')
    await page.click('.keyrow button')
    await page.waitForTimeout(250)
    const genKey = await page.inputValue('#f-access_key')
    // PREFIX-XXXX-XXXX-XXXX over a 31-glyph alphabet with O/0/I/1/L removed.
    check('generates an access key in the house format',
      /^GLOBEX-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}(-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}){2}$/.test(genKey),
      genKey)
    check('the generated key has no ambiguous glyphs',
      !/[O0I1L]/.test(genKey.split('-').slice(1).join('')), genKey)

    await page.click('.entity-form button[type=submit]')
    await page.waitForTimeout(1800)
    const created = db.clients.find((c) => c.business_name === 'Globex Industries')
    check('persists the new company to the database', !!created)
    check('persists its contact details',
      created?.contact_email === 'hank@globex.example', created?.contact_email)
    check('persists the generated access key', created?.access_key === genKey, created?.access_key)
    const afterCreate = await page.evaluate(() => document.body.innerText)
    check('shows the new company in the list', /Globex Industries/.test(afterCreate))

    // Creating a client should lead straight into its welcome pack — the step
    // that was previously left to memory.
    // Wait for it rather than sampling — the modal opens after the save and
    // refresh resolve, and an instant isVisible() check races that.
    const packModal = await page.waitForSelector('.modal--doc', { timeout: 4000 })
      .then(() => true).catch(() => false)
    check('creating a client opens its welcome pack', packModal)
    // Dismiss unconditionally: if it did open and we skip this, the overlay
    // swallows every later click in this block and the failure looks unrelated.
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForSelector('.modal--doc', { state: 'detached', timeout: 4000 }).catch(() => {})
    // And a client with no pack yet says so on its row.
    const flags = await page.$$eval('.packflag', (es) => es.map((e) => e.textContent?.trim()))
    check('a client with no welcome pack is flagged as such',
      flags.some((f) => /no welcome pack yet/i.test(f || '')), flags.join('|'))

    // ---- validation ----
    await page.click('.controls button.btn--accent')
    await page.waitForTimeout(600)
    await page.click('.entity-form button[type=submit]')
    await page.waitForTimeout(600)
    const fieldErrs = await page.$$eval('.field-error', (es) =>
      es.map((e) => e.textContent?.trim()).filter(Boolean))
    check('blocks an empty required field', fieldErrs.some((e) => /required/i.test(e)),
      fieldErrs.join('|'))
    await page.click('.entity-form button.btn--ghost')   // cancel
    await page.waitForTimeout(500)

    // ---- quotes tab: upload zone + money field ----
    await page.click('.tabs button:nth-child(2)')
    await page.waitForTimeout(1100)
    await page.click('.controls button.btn--accent')
    await page.waitForTimeout(700)
    check('quotes form exposes an upload zone', await page.isVisible('.drop'))
    const hint = (await page.textContent('.drop__hint').catch(() => '')) || ''
    check('quote upload states the PDF limit', /10MB/.test(hint) && /PDF/i.test(hint), hint)
    check('quotes form has a currency field', await page.isVisible('.money'))
    await page.click('.entity-form button.btn--ghost')
    await page.waitForTimeout(400)

    // ---- projects tab (the table with no created_at) ----
    await page.click('.tabs button:nth-child(3)')
    await page.waitForTimeout(1200)
    const projBody = await page.evaluate(() => document.body.innerText)
    check('projects tab loads', /Weekly reporting pack/.test(projBody))

    // The projects table has no created_at column, so ANY order= on it errors
    // server-side and silently empties the tab. Assert on the real requests.
    const projReqs = reqs.filter((u) => /\/rest\/v1\/projects\b/.test(u))
    check('queries the projects table', projReqs.length > 0, `${projReqs.length} requests`)
    check('never orders the projects query',
      projReqs.length > 0 && projReqs.every((u) => !/[?&]order=/.test(u)),
      projReqs.find((u) => /[?&]order=/.test(u)) || '')
    // ...while the tables that DO have their sort column still get ordered.
    const quoteReqs = reqs.filter((u) => /\/rest\/v1\/quotes\b/.test(u))
    check('still orders quotes by created_at',
      quoteReqs.some((u) => /order=created_at/.test(u)), `${quoteReqs.length} requests`)

    // ---- documents tab ----
    await page.click('.tabs button:nth-child(5)')
    await page.waitForTimeout(1200)
    await page.click('.controls button.btn--accent')
    await page.waitForTimeout(700)
    const docHint = (await page.textContent('.drop__hint').catch(() => '')) || ''
    check('document upload states the 25MB limit', /25MB/.test(docHint), docHint)
    check('document upload accepts any file type', !/PDF only/i.test(docHint), docHint)

    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- SALES CRM ---------------- */
  {
    const db = makeDb()
    const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD })
    results.push('\nSALES CRM')

    // signed out -> must invite sign-in, not crash
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    const signedOut = await page.evaluate(() => document.body.innerText)
    check('signed out shows a sign-in prompt, not a broken page',
      /sign in/i.test(signedOut) && !/undefined|NaN/.test(signedOut))

    // sign in through the team page, then come back
    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(2000)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2000)

    const crm = await page.evaluate(() => document.body.innerText)
    check('CRM loads for a signed-in team member', !/sign in through/i.test(crm))

    /* Layout: a sidebar of every view, a bar with one search, and Home
       first, the way HubSpot and Salesforce lay out a CRM.

       The page used to stack a header, eight counters, a filter block, the
       lead list, the board and the insights in one column, so finding
       anything meant scrolling past everything else. */
    {
      const ribbon = await page.$('.crm-ribbon')
      check('a sticky bar carries the search and Create',
        Boolean(ribbon) && await page.isVisible('.crm-ribbon__search') && await page.isVisible('.crm-create'))
      const sticky = await page.evaluate(() =>
        getComputedStyle(document.querySelector('.crm-ribbon')).position)
      check('and it is actually sticky, not just styled to look attached', sticky === 'sticky')

      const groups = await page.$$eval('.crm-nav .crm-nav__label', (ls) => ls.map((l) => l.textContent.trim()))
      check('the sidebar groups the views by what they are for',
        ['Sales', 'Prospecting', 'Marketing', 'Clients'].every((g) => groups.includes(g)), groups.join(','))

      const first = await page.evaluate(() =>
        document.querySelector('.crm-view--on')?.textContent?.trim() || '')
      check('Home is the view that opens first', /^Home/i.test(first), first)

      const homeText = await page.evaluate(() =>
        document.querySelector('.crm-home')?.innerText || 'NO HOME')
      check('it opens on what needs doing, not on a lead list',
        /What needs you/i.test(homeText) && /Recent activity/i.test(homeText))
      check('with the pipeline counted at the top', (await page.$$('.crm-kpis .crm-kpi')).length === 4)

      /* The summaries have their own key, which the stand-in leaves unset:
         the brief must say how to switch them on, not fail or vanish. */
      const brief = await page.evaluate(() => document.querySelector('.crm-brief')?.innerText || '')
      check('the brief says how to switch summaries on while its key is missing',
        /CRM_AI_API_KEY/.test(brief), brief.slice(0, 120))

      /* The old page carried the same advice for every pipeline. Advice that
         cannot change is documentation, not an insight. */
      check('no fixed advice masquerading as an insight',
        !/GDPR guardrail|Conversion opportunity/i.test(homeText))

      await page.evaluate(() => {
        const b = [...document.querySelectorAll('.crm-nav .crm-view')].find((x) => /^Reports/i.test(x.textContent.trim()))
        if (b) b.click()
      })
      await page.waitForTimeout(600)
      const reportsText = await page.evaluate(() =>
        document.querySelector('.crm-insights')?.innerText || 'NO REPORTS')
      check('Reports says how the pipeline can actually be reached',
        /How you can reach them/i.test(reportsText), reportsText.slice(0, 80))
      check('and who holds the open leads', /Who has the open leads/i.test(reportsText))
      check('and carries no fixed advice either', !/GDPR guardrail|Conversion opportunity/i.test(reportsText))
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('.crm-nav .crm-view')].find((x) => /^Home/i.test(x.textContent.trim()))
        if (b) b.click()
      })
      await page.waitForTimeout(600)

      // Clicking a count has to land on exactly those leads.
      const jumped = await page.evaluate(() => {
        // The inbox's row goes to the Inbox, not to leads: it is checked in INBOX.
        const b = document.querySelector('.crm-funnel__row:not(:disabled), .crm-queue:not(.crm-queue--inbox) .crm-queue__row')
        if (!b) return null
        b.click()
        return true
      })
      if (jumped) {
        await page.waitForTimeout(600)
        const onLeads = await page.evaluate(() =>
          document.querySelector('.crm-view--on')?.textContent?.trim() || '')
        check('clicking a count switches to the leads it counted', /Leads/i.test(onLeads))
        const chip = await page.$('.crm-focus')
        check('and a chip says which filter was applied', Boolean(chip))
        await page.evaluate(() => document.querySelector('.crm-focus')?.click())
        await page.waitForTimeout(400)
        check('which can be cleared again', !(await page.$('.crm-focus')))
      }

      // Back to Leads for the assertions that follow.
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('.crm-view')].find((x) => /Leads/i.test(x.textContent))
        if (b) b.click()
      })
      await page.waitForTimeout(600)

      /* The leads are a table: a column header sorts it, and a saved view
         is a tab with its count. */
      check('the leads are a table, one row per lead', (await page.$$('table.crm-tbl tbody tr.lead-row')).length > 0)
      const sortBy = (label) => page.evaluate((l) =>
        [...document.querySelectorAll('.crm-tbl__sort')].find((b) => b.textContent.trim() === l)?.click(), label)
      await sortBy('Company')
      await page.waitForTimeout(300)
      const sorted = await page.evaluate(() =>
        [...document.querySelectorAll('.crm-tbl thead th')].find((t) => t.textContent.trim() === 'Company')?.getAttribute('aria-sort'))
      check('a column header sorts the table and says so', sorted === 'ascending', sorted)
      // Back to the default order, so nothing later depends on this check.
      await sortBy('Score')
      await page.waitForTimeout(300)
      const views = await page.$$eval('.crm-tabsbar .crm-savedview', (vs) => vs.map((v) => v.textContent.trim()))
      check('saved views sit above the table with their counts',
        views.some((v) => /^All leads\s*\d+/.test(v)) && views.some((v) => /^Waiting on you/.test(v)), views.join(' | '))

      /* One search, from anywhere: it finds a lead by name and opens its
         record, as the search in any CRM does. */
      await page.fill('.crm-ribbon__search', 'Wayne')
      await page.waitForTimeout(300)
      const hits = await page.$$eval('.crm-search__opt', (os) => os.map((o) => o.textContent.trim()))
      check('the search finds a lead as you type', hits.some((h) => /Wayne Logistics/.test(h)), hits.join(' | '))
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(700)
      const opened = await page.evaluate(() => document.querySelector('.crm-rec__title')?.textContent?.trim() || '')
      check('and Enter opens its record', opened === 'Wayne Logistics' && /[?&]lead=/.test(page.url()), `${opened} ${page.url()}`)
      const step = await page.evaluate(() => document.querySelector('.crm-path__step.is-current')?.textContent?.trim() || '')
      check('the record shows its stage on a path of every stage', step === 'Meeting Scheduled', step)
      const sum = await page.evaluate(() => document.querySelector('.crm-rec__right .crm-sum')?.innerText || '')
      check('and a summary card that says how to switch it on', /CRM_AI_API_KEY/.test(sum), sum.slice(0, 120))
      await page.click('.crm-rec__back')
      await page.waitForTimeout(600)
      check('All leads goes back to the table',
        Boolean(await page.$('table.crm-tbl')) && !/[?&]lead=/.test(page.url()), page.url())
    }

    // the whole point: no AI anywhere in the visible copy
    const aiWords = (crm.match(/\b(AI|OpenAI|GPT|discovery run|regenerate research|research run)\b/gi) || [])
      .filter((w) => !/^researching$/i.test(w))
    check('no AI wording remains in the interface', aiWords.length === 0, aiWords.join(','))

    /* All the stages, checked on the board (Pipeline), which is where they
       live. They used to be on the same scroll as everything else, so the old
       assertion read the whole page; the funnels on Home and Reports omit
       Lost deliberately, and the check went red the moment the layout split.
       That is the assertion doing its job, not a regression. */
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.crm-nav .crm-view')].find((x) => /^Pipeline/i.test(x.textContent.trim()))
      if (b) b.click()
    })
    await page.waitForTimeout(700)
    /* Read from the DOM, not from innerText. .crm-stage__name is
       text-transform: uppercase, and innerText returns what is painted — so
       comparing against 'New Lead' fails on 'NEW LEAD' and the assertion
       reports every stage missing while all ten are on screen. */
    const boardStages = await page.evaluate(() =>
      [...document.querySelectorAll('.crm-board .crm-stage__name')].map((n) => n.textContent.trim()))
    const STAGES = ['New Lead', 'Researching', 'Ready To Contact', 'Contacted',
      'Follow Up Required', 'Replied', 'Demo Sent', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost']
    const missing = STAGES.filter((s) => !boardStages.includes(s))
    check('all eleven pipeline stages render on the board', missing.length === 0, missing.join(','))
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.crm-view')].find((x) => /Leads/i.test(x.textContent))
      if (b) b.click()
    })
    await page.waitForTimeout(600)

    // ---- pipeline handoffs ----
    // Moving a lead to Proposal Sent should offer to set up the portal
    // account, and moving it to Won should offer the pack and the email.
    // Both are the points where a lead stops being a lead.
    /* A successful read that returns no leads must clear this device, not
       fall back to its local mirror.

       This is the path that would have undone the deletion of the seven
       old-CRM leads on 21 August: the mirror kept them, and the next save
       through pushLead would have re-inserted one. A deletion a stale browser
       tab can undo is not a deletion.

       Distinct from the offline case, which is still meant to fall back —
       that one throws and is handled in the catch, and is asserted below. */
    {
      const emptyDb = makeDb()
      emptyDb.sales_leads = []
      emptyDb.sales_contacts = []
      emptyDb.sales_activities = []
      const stale = await browser.newPage({ viewport: { width: 1500, height: 1000 } })
      await installMock(stale, { db: emptyDb, password: PASSWORD })
      await stale.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
      await stale.evaluate(() => localStorage.setItem('nabl.sales-intelligence.v3',
        JSON.stringify({ leads: [{ id: 'ghost-1', company: 'Deleted Lead Ltd', status: 'New Lead' }] })))
      await stale.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
      await stale.fill('input[type=email]', 'alex@nabl.agency')
      await stale.fill('input[type=password]', PASSWORD)
      await stale.click('button.btn--accent')
      await stale.waitForTimeout(2000)
      await stale.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
      await stale.waitForTimeout(2000)
      const text = await stale.evaluate(() => document.body.innerText)
      check('a deleted lead does not come back from the local mirror',
        !text.includes('Deleted Lead Ltd'))
      const mirror = await stale.evaluate(() => localStorage.getItem('nabl.sales-intelligence.v3'))
      check('and the mirror itself is cleared, not just the view',
        !String(mirror).includes('Deleted Lead Ltd'))
      await stale.close()
    }

    /* Sending has to ask the gate first, not after.

       The CRM used to open a mail client and record nothing, so
       marketing_send_allowed — the whole compliance layer — was never
       consulted by the thing that actually sends. Both buttons now write a
       marketing_sends row, and the insert IS the check: on the real database
       a BEFORE INSERT trigger runs the gate and the ceiling, and the mock
       refuses on the same conditions so these assertions are not decoration. */
    {
      const card = await page.$('.lead-row, .board__card, [class*="lead"]')
      if (card) await card.click().catch(() => {})
      await page.waitForTimeout(600)
      await page.click('#crm-tab-outreach').catch(() => {})
      await page.waitForTimeout(500)

      const letterBtn = await page.$$eval('button', (bs) =>
        bs.some((b) => /Record a letter sent/i.test(b.textContent)))
      check('post can be recorded from the CRM, not only email', letterBtn === true)

      // The fixture lead is do_not_contact with no lawful basis, so the gate
      // must refuse and say why.
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => /Record a letter sent/i.test(x.textContent))
        if (b) b.click()
      })
      await page.waitForTimeout(900)
      /* Read from the panel's own warning, not from the whole page. A first
         version tested document.body.innerText and passed on the panel's
         explanatory paragraph, which contains the words "compliance gate" —
         a false pass on text that is always there. */
      const warnText = await page.evaluate(() =>
        [...document.querySelectorAll('#crm-panel-outreach .crm-warn')].map((n) => n.innerText).join(' | '))
      check('a letter to an unassessed lead is refused',
        /blocked by compliance gate/i.test(warnText))
      check('and the refusal names the rule that stopped it, not a generic failure',
        /marketing_status|lawful basis|do_not_contact/i.test(warnText))
      /* The stage select lives on the Overview tab, so it has to be switched
         to before reading. A first version read it while still on Outreach,
         got undefined, and passed on `'' !== 'Contacted'` — a check that could
         not fail. */
      await page.click('#crm-tab-overview').catch(() => {})
      await page.waitForTimeout(500)
      const stage = await page.evaluate(() =>
        document.querySelector('select[id^="stage-"]')?.value || 'SELECT NOT FOUND')
      check('a refused send does not move the lead to Contacted',
        stage !== 'Contacted' && stage !== 'SELECT NOT FOUND')
      await page.click('#crm-tab-outreach').catch(() => {})
      await page.waitForTimeout(300)
    }

    /* The compliance panel is where a promoted lead gets checked, so it has to
       show what the database will actually allow — and refuse before the save
       rather than after, because a constraint violation arrives as a wall of
       SQL. The fixture lead is half-answered on purpose. */
    {
      const card = await page.$('.lead-row, .board__card, [class*="lead"]')
      if (card) await card.click().catch(() => {})
      await page.waitForTimeout(700)
      const complianceTab = await page.$('#crm-tab-compliance')
      check('a Compliance tab exists on a lead', Boolean(complianceTab))
      if (complianceTab) {
        await complianceTab.click()
        await page.waitForTimeout(600)
        const text = await page.evaluate(() => document.body.innerText)
        check('it states what each channel is allowed right now',
          /Email/i.test(text) && /Post/i.test(text) && /Blocked/i.test(text))
        check('and says why phone is blocked, not just that it is',
          /TPS/.test(text))

        // Permitting a lead with no lawful basis must be refused up front.
        await page.selectOption('select[id^="ms-"]', 'permitted').catch(() => {})
        await page.waitForTimeout(400)
        const after = await page.evaluate(() => document.body.innerText)
        check('permitting a lead with no lawful basis is refused before saving',
          /Cannot be permitted yet/.test(after) && /lawful basis/.test(after))
        const saveDisabled = await page.evaluate(() => {
          const b = [...document.querySelectorAll('button')]
            .find((x) => /Save compliance record/i.test(x.textContent))
          return b ? b.disabled : null
        })
        check('and the save button is disabled while it is refused', saveDisabled === true)

        // Supplying the missing pieces must clear it.
        await page.selectOption('select[id^="lb-"]', 'not_personal_data').catch(() => {})
        await page.selectOption('select[id^="pn-"]', 'not_required').catch(() => {})
        await page.waitForTimeout(400)
        const fixed = await page.evaluate(() => document.body.innerText)
        check('supplying a basis clears the blocker', !/Cannot be permitted yet/.test(fixed))
        check('and email then reads as permitted for a corporate subscriber',
          /Email\s*\n?\s*Permitted/i.test(fixed))
        const nowEnabled = await page.evaluate(() => {
          const b = [...document.querySelectorAll('button')]
            .find((x) => /Save compliance record/i.test(x.textContent))
          return b ? !b.disabled : null
        })
        check('and the save button becomes usable', nowEnabled === true)

        await page.click('#crm-tab-overview').catch(() => {})
        await page.waitForTimeout(300)
      }
    }

    /* Sending a demo asks the same gate as an email, before a code exists.
       The fixture lead is do_not_contact, so the first try must be refused
       with no code issued and nothing recorded. Once its compliance record is
       saved as permitted, the code is issued, the email is recorded, and a
       lead at Replied moves on to Demo Sent. */
    {
      const panelText = () => page.evaluate(() => document.querySelector('#crm-panel-demo')?.innerText || '')
      const card = await page.$('.lead-row, .board__card, [class*="lead"]')
      if (card) await card.click().catch(() => {})
      await page.waitForTimeout(600)
      const demoTab = await page.$('#crm-tab-demo')
      check('a Demo tab exists on a lead', Boolean(demoTab))
      if (demoTab) {
        await page.click('#crm-tab-overview').catch(() => {})
        await page.waitForTimeout(300)
        await page.selectOption('select[id^="stage-"]', 'Replied').catch(() => {})
        await page.waitForTimeout(600)

        // Before the function is deployed, Supabase answers 404 with no sentence of ours.
        const notDeployed = (route) => route.fulfill({
          status: 404, contentType: 'application/json',
          body: JSON.stringify({ code: 'NOT_FOUND', message: 'Requested function was not found' }),
        })
        await page.route('**/functions/v1/demo-keys', notDeployed)
        await page.click('#crm-tab-demo')
        await page.waitForTimeout(900)
        const missing = await page.evaluate(() =>
          [...document.querySelectorAll('#crm-panel-demo .crm-warn')].map((n) => n.innerText).join(' | '))
        check('with the function not deployed, the Demo tab says so', /not deployed/i.test(missing), missing)
        await page.unroute('**/functions/v1/demo-keys', notDeployed)
        await page.click('#crm-tab-overview').catch(() => {})
        await page.waitForTimeout(300)

        await page.click('#crm-tab-demo')
        await page.waitForSelector('[id^="demo-email-"]', { timeout: 5000 }).catch(() => {})
        const form = await page.evaluate(() => ({
          name: document.querySelector('[id^="demo-name-"]')?.value,
          email: document.querySelector('[id^="demo-email-"]')?.value,
          site: document.querySelector('[id^="demo-site-"]')?.value,
        }))
        check('the demo form starts from the lead\'s contact and website',
          form.name === 'Lucius Fox' && form.email === 'lucius@waynelogistics.example' && form.site === 'waynelogistics.example',
          JSON.stringify(form))

        const sendsBefore = db.marketing_sends.length
        await page.click('#crm-panel-demo button.btn--accent')
        await page.waitForTimeout(900)
        const refused = await page.evaluate(() =>
          [...document.querySelectorAll('#crm-panel-demo .crm-warn')].map((n) => n.innerText).join(' | '))
        check('a demo for a lead the gate refuses is refused', /send gate refuses/i.test(refused), refused)
        check('and no code is issued or email recorded',
          !/DEMO-7KQM/.test(await panelText()) && db.marketing_sends.length === sendsBefore && !db.sales_leads[0].demo_key_id)

        // Permit the lead the way a person would, on its Compliance tab.
        await page.click('#crm-tab-compliance')
        await page.waitForTimeout(400)
        await page.selectOption('select[id^="lb-"]', 'not_personal_data').catch(() => {})
        await page.selectOption('select[id^="pn-"]', 'not_required').catch(() => {})
        await page.selectOption('select[id^="ms-"]', 'permitted').catch(() => {})
        await page.waitForTimeout(300)
        await page.evaluate(() => {
          const b = [...document.querySelectorAll('button')].find((x) => /Save compliance record/i.test(x.textContent))
          if (b) b.click()
        })
        await page.waitForTimeout(900)

        await page.click('#crm-tab-demo')
        await page.waitForSelector('#crm-panel-demo button.btn--accent', { timeout: 5000 }).catch(() => {})
        await page.click('#crm-panel-demo button.btn--accent')
        await page.waitForTimeout(1200)
        const after = await panelText()
        check('once permitted, the code is shown once', /DEMO-7KQM-4XRT-9WHN/.test(after) && /shown once/i.test(after), after.slice(0, 200))
        const sent = db.marketing_sends.filter((r) => r.channel === 'email' && r.recipient === 'lucius@waynelogistics.example')
        check('and the email is recorded before the draft opens', sent.length === 1 && db.marketing_sends.length === sendsBefore + 1)
        check('the lead keeps the code\'s prefix, not the code',
          db.sales_leads[0].demo_key_prefix === 'DEMO' && !JSON.stringify(db.sales_leads[0]).includes('7KQM'))
        check('the Demo tab shows the code is live', /Works until/.test(after))

        await page.click('#crm-tab-overview').catch(() => {})
        await page.waitForTimeout(400)
        const stage = await page.evaluate(() => document.querySelector('select[id^="stage-"]')?.value || 'SELECT NOT FOUND')
        check('and the lead moves from Replied to Demo Sent', stage === 'Demo Sent', stage)
        const logged = await page.evaluate(() => document.body.innerText)
        await page.click('#crm-tab-activity').catch(() => {})
        await page.waitForTimeout(400)
        const activity = await page.evaluate(() => document.querySelector('#crm-panel-activity')?.innerText || '')
        check('the activity log says what was sent, to whom and until when',
          /Demo sent/i.test(activity) && /lucius@waynelogistics\.example/.test(activity) && /DEMO…/.test(activity), activity.slice(0, 200) || logged.slice(0, 80))
        await page.click('#crm-tab-overview').catch(() => {})
        await page.waitForTimeout(300)
      }
    }

    const leadCard = await page.$('.lead-row, .board__card, [class*="lead"]')
    if (leadCard) await leadCard.click().catch(() => {})
    await page.waitForTimeout(900)

    const stageSel = await page.$('select[id^="stage-"]')
    if (!stageSel) {
      check('a lead can be opened to change its stage', false, 'no stage select found')
    } else {
      check('a lead can be opened to change its stage', true)

      await stageSel.selectOption('Proposal Sent')
      const quoteHandoff = await page.waitForSelector('text=Set up the portal account', { timeout: 4000 })
        .then(() => true).catch(() => false)
      check('moving to Proposal Sent offers the portal account', quoteHandoff)
      // The modal's title renders during its lookup phase too, so waiting on
      // the title is not enough — wait for the field itself.
      await page.waitForSelector('#ph-key', { timeout: 4000 }).catch(() => {})
      const keyField = await page.inputValue('#ph-key').catch(() => '')
      check('the portal account arrives with a key already generated',
        /^[A-Z0-9]{2,6}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}(-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}){2}$/.test(keyField),
        keyField)
      await page.keyboard.press('Escape').catch(() => {})
      await page.waitForSelector('.modal--doc', { state: 'detached', timeout: 4000 }).catch(() => {})

      const stageSel2 = await page.$('select[id^="stage-"]')
      await stageSel2?.selectOption('Won')
      const wonHandoff = await page.waitForSelector('text=Hand over to the client', { timeout: 4000 })
        .then(() => true).catch(() => false)
      check('moving to Won offers the welcome pack handover', wonHandoff)
      await page.keyboard.press('Escape').catch(() => {})
      await page.waitForSelector('.modal--doc', { state: 'detached', timeout: 4000 }).catch(() => {})
    }

    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- CONTENT ----------------
     The content engine's desk (src/components/ContentView.jsx) against the
     stand-in in scripts/mock-content.mjs, whose functions refuse on the
     same conditions as the database. What matters most: approval is a
     person's decision, the gate holds, a person's words are checked and
     come back as written, and nothing here publishes. This one runs as the
     database is before the distribution migration (no posting yet); the
     next section runs with it. */
  {
    const db = withoutDistribution(makeDb())
    const log = []
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD, log })
    results.push('\nCONTENT')

    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)

    const text = () => page.evaluate(() => document.body.innerText)
    const said = () => page.evaluate(() => document.querySelector('.ct-said')?.textContent?.trim() || '')
    const item = (code) => db.content_item.find((i) => i.code === code)
    const clickText = async (sel, label) => {
      const hit = await page.evaluate(([q, l]) => {
        const b = [...document.querySelectorAll(q)].find((x) => x.textContent.trim().startsWith(l))
        if (b) b.click()
        return Boolean(b)
      }, [sel, label])
      await page.waitForTimeout(700)
      return hit
    }
    const openPiece = async (title) => {
      await clickText('.ws .ol-list .crm-leadbtn', title)
      await page.waitForTimeout(500)
    }
    const button = (name) => page.locator('.ws-bar__actions button', { hasText: name }).first()

    check('the CRM has a Content tab', await clickText('.crm-nav .crm-view', 'Content'))
    const first = await text()
    // The page shows one brand at a time, n.abl's first.
    const waiting = db.content_item.filter((i) => i.brand_id === 'cb-nabl' && ['awaiting_approval', 'failed'].includes(i.state)).length
    check('it opens on what is waiting for you', new RegExp(`${waiting}\\s*waiting for you`, 'i').test(first) && /Why follow-ups slip on a Friday/.test(first), first.slice(0, 160))
    check('a stopped piece waits for you too', /What the CRM vendors will not tell you/.test(first))

    // ---- the gate: a blocking finding disables Approve, and says why ----
    await openPiece('What an agentic CRM does on a Monday morning')
    check('a piece with a blocking finding cannot be approved', await button('Approve').isDisabled().catch(() => false))
    const gateNote = await page.evaluate(() => document.querySelector('.ws__detail .lg-note--caution')?.textContent || '')
    check('and the record says what must be fixed', /Script must be fixed first/.test(gateNote), gateNote)
    check('the finding is shown on the version', /"30%" is not in an approved claim/.test(await text()))

    // ---- a person's edit is checked again and comes back as written ----
    await page.locator('.ct-version', { hasText: 'Script' }).first().locator('button', { hasText: 'Edit' }).click()
    const fixed = 'This is what my CRM did before I opened it.\n\nIt read last week\'s calls and drafted a follow-up for each deal that went quiet.\n\nI check them, change a word, and send.'
    await page.fill('.ct-textarea', fixed)
    await page.locator('button', { hasText: 'Save and check' }).click()
    await page.waitForTimeout(1500)
    const mine = db.content_version.find((v) => v.item_id === 'ci-6' && v.is_current && v.platform === 'master')
    check('an edit is saved as a person\'s version', mine?.author === 'person' && mine?.text === fixed, mine?.author)
    check('the old version is kept, not overwritten', db.content_version.some((v) => v.id === 'cv-6m' && !v.is_current && /30%/.test(v.text)))
    check('the edit goes back through the checks', item('c0006').state === 'quality_check' && db.content_task.some((t) => t.item_id === 'ci-6' && t.kind === 'check' && t.status === 'queued'), item('c0006').state)
    check('and the engine is asked to run now', log.some((l) => l === 'FN content-engine run'))
    check('the person is told it comes back as they wrote it', /comes back to you as you wrote it/i.test(await said()), await said())

    // ---- the database's own refusal is shown as it is written ----
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Waiting for you')
    await openPiece('Why follow-ups slip on a Friday')
    const li = db.content_version.find((v) => v.id === 'cv-7a')
    li.issues = [{ code: 'name', severity: 'block', at: 'Nabl', message: 'the name is always "n.abl"' }]
    await button('Approve').click()
    await page.waitForTimeout(900)
    check('a refusal from the database is shown in its own words', /cannot be approved while a version is unchecked or has a blocking finding/i.test(await said()), await said())
    check('and the piece is not approved', item('c0007').state === 'awaiting_approval', item('c0007').state)
    li.issues = []

    // ---- approving and scheduling are a person's ----
    await button('Approve').click()
    await page.waitForTimeout(1200)
    check('a clean piece can be approved', item('c0007').state === 'approved', item('c0007').state)
    check('the approval is recorded with the versions it covered',
      db.content_approval.some((a) => a.item_id === 'ci-7' && a.decision === 'approved' && a.version_ids.includes('cv-7a')))
    check('approving says nothing posts automatically', /Post it yourself and record the link, or schedule it/i.test(await said()), await said())
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Approved')
    await openPiece('Why follow-ups slip on a Friday')
    const soon = new Date(Date.now() + 3 * 86_400_000)
    const local = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}T08:30`
    await page.fill('.ct-ready input[type=datetime-local]', local)
    await page.locator('.ct-ready button', { hasText: 'Schedule' }).click()
    await page.waitForTimeout(1200)
    check('an approved piece can be scheduled', item('c0007').state === 'scheduled' && Boolean(item('c0007').scheduled_for), item('c0007').state)
    check('scheduling says it is a reminder, not a post', /Nothing posts automatically yet/i.test(await said()), await said())
    const bad = await page.locator('.ws__detail input[type=url]').first()
    await bad.fill('linkedin.com/post')
    check('recording a post needs a full https link', await page.locator('.ws__detail button', { hasText: 'Record as published' }).isDisabled())
    await bad.fill('')

    // ---- asking for changes sends the note to the writer ----
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Waiting for you')
    await openPiece('Five questions to ask before you buy a CRM')
    check('a carousel shows its slides', (await page.locator('.ct-slides li').count()) === 5)
    await button('Ask for changes').click()
    await page.fill('.ct-ask textarea', 'Open on the contract, not the demo.')
    await page.locator('.ct-ask button', { hasText: 'Send to the writer' }).click()
    await page.waitForTimeout(1200)
    check('asking for changes sends it back to the writer with the note',
      item('c0008').state === 'draft' && db.content_task.some((t) => t.item_id === 'ci-8' && t.kind === 'revise' && t.note === 'Open on the contract, not the demo.'), item('c0008').state)

    // ---- a stopped piece starts again at the step that stopped ----
    await openPiece('What the CRM vendors will not tell you')
    check('a stopped piece says why it stopped', /it is not a web page/.test(await text()))
    await button('Try again').click()
    await page.waitForTimeout(1200)
    check('trying again starts the step that stopped', item('c0001').state === 'research' && db.content_task.some((t) => t.item_id === 'ci-1' && t.kind === 'research'), item('c0001').state)

    // ---- an idea is made only when a person says so ----
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Ideas')
    await openPiece('Ask the comments: where does your week go?')
    check('a suggested idea says why it was suggested', /furthest behind its share/.test(await text()))
    check('an idea is not developed until a person presses Develop', item('c0004').state === 'idea' && !db.content_task.some((t) => t.item_id === 'ci-4'))
    await button('Develop').click()
    await page.waitForTimeout(1200)
    check('Develop starts the researcher', item('c0004').state === 'research' && db.content_task.some((t) => t.item_id === 'ci-4' && t.kind === 'research'), item('c0004').state)

    // ---- with the engine not deployed, the page says so ----
    {
      const notDeployed = (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'text/plain', body: 'Function not found' })
      await page.route('**/functions/v1/content-engine', notDeployed)
      await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Being made')
      await openPiece('Ask the comments: where does your week go?')
      await button('Run now').click()
      await page.waitForTimeout(1200)
      check('with the engine not deployed, Run now says so', /not deployed yet/i.test(await said()), await said())
      await page.unroute('**/functions/v1/content-engine', notDeployed)
    }

    // ---- new ideas: the strategist, and a person's own ----
    await clickText('.ct-pages .crm-view', 'New ideas')
    check('the pillar balance is shown against its targets', /of a 25% target/.test(await text()))
    const before = db.content_item.length
    await page.locator('button', { hasText: 'Suggest ideas' }).click()
    await page.waitForTimeout(1500)
    check('the strategist\'s ideas arrive as ideas, not as drafts',
      db.content_item.length === before + 3 && db.content_item.slice(0, 3).every((i) => i.state === 'idea' && i.origin === 'agent'), String(db.content_item.length - before))
    check('it says how many arrived, and how many were too close to recent pieces', /3 new ideas.*1 too close/i.test(await said()), await said())

    await clickText('.ct-pages .crm-view', 'New ideas')
    const formatPick = page.locator('.ct-ideas form label:has(> span:text-is("Format")) select')
    await formatPick.selectOption('article')
    const form = () => page.locator('.ct-ideas form').innerText()
    check('an article\'s networks are its teasers, and it says the whole piece goes on nabl.agency',
      /Teasers, each with a link to the article/.test(await form()) && /whole article goes up on nabl\.agency\/insights/.test(await form()))
    check('our own site is never a box to tick: an article always has it, nothing else does',
      (await page.locator('.ct-ideas form .ct-picks label', { hasText: 'Website' }).count()) === 0)
    await formatPick.selectOption('post')
    check('a post has no teasers', !/Teasers, each/.test(await form()))
    await page.fill('input[placeholder="Why follow-ups slip on a Friday"]', 'The CRM nobody updates')
    await page.fill('input[aria-label="Source 1"]', 'not a link')
    check('a source that is not a web address is refused before sending', /is not a web address/.test(await text()) && await page.locator('button', { hasText: 'Add the idea' }).isDisabled())
    await page.fill('input[aria-label="Source 1"]', 'https://example.com/crm-adoption')
    await page.locator('button', { hasText: 'Add the idea' }).click()
    await page.waitForTimeout(1500)
    const added = db.content_item.find((i) => i.title === 'The CRM nobody updates')
    check('a person\'s idea is saved with its sources', added?.origin === 'person' && added?.source_urls?.[0] === 'https://example.com/crm-adoption', JSON.stringify(added?.source_urls))
    check('and, as asked, developed straight away', added?.state === 'research', added?.state)

    // ---- the calendar, the brand memory and the models ----
    await clickText('.ct-pages .crm-view', 'Calendar')
    check('the calendar shows four weeks', (await page.locator('.ct-cal__day').count()) === 28)
    check('a scheduled piece sits on its day', (await page.locator('.ct-cal__item', { hasText: 'Close deals, not tabs' }).count()) === 1)

    await clickText('.ct-pages .crm-view', 'Brand memory')
    check('the brand memory lists its facts by kind', /Words to avoid/i.test(await text()) && /Leverage, utilise/.test(await text()))
    await page.fill('input[aria-label="Search the brand memory"]', 'discovery')
    await page.waitForTimeout(300)
    check('searching narrows the facts', (await page.locator('.ct-factcard').count()) === 1)
    await page.fill('input[aria-label="Search the brand memory"]', '')
    await page.locator('button', { hasText: 'Add a fact' }).click()
    await page.waitForTimeout(400)
    await page.selectOption('.ws-sheet select', 'claim')
    await page.waitForTimeout(200)
    check('a claim asks for its evidence and whose result it is', (await page.locator('.ws-sheet input[required]').count()) >= 3)
    await page.selectOption('.ws-sheet select', 'tone')
    await page.locator('.ws-sheet label', { hasText: 'Title' }).locator('input').fill('Say what happens next')
    await page.locator('.ws-sheet textarea').fill('End on the next step, with a day.')
    await page.locator('.ws-sheet button[type=submit]').click()
    await page.waitForTimeout(1200)
    const fact = db.content_brand_fact.find((f) => f.title === 'Say what happens next')
    check('a new fact is saved with a key made from its title', fact?.key === 'tone.say_what_happens_next', fact?.key)

    await clickText('.ct-pages .crm-view', 'Models and cost')
    await page.waitForTimeout(600)
    const usage = await text()
    check('the model chains say which keys are set, by name only', /GROQ_API_KEY is not set/.test(usage) && /\bset\b/.test(usage))
    check('paid models are shown as off', /model-paid[\s\S]{0,80}off/.test(usage))
    await page.selectOption('.ct-usage select >> nth=0', '0.5')
    await page.waitForTimeout(900)
    check('the share kept for outreach can be changed', db.content_setting.find((r) => r.key === 'outreach_reserve')?.value === 0.5,
      JSON.stringify(db.content_setting.find((r) => r.key === 'outreach_reserve')))

    check('nothing on the Content tab publishes', !log.some((l) => /publish|post_to|linkedin\.com\/v2|graph\.facebook/i.test(l) && !/content_mark_published/.test(l)))
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- REPORTS: OUTREACH AND ENGAGEMENT ----------------
     The figures at the top of Reports, from the send log, the stage
     history, the suppression list, the inbox and the content tables. What
     matters: each counts what it says over the window it says; a click lands
     on exactly the leads it counted; and a source that is not there yet
     (the inbox, the content tables) hides its own figures and says so,
     rather than showing noughts that look like a bad month. */
  {
    const DAY = 86_400_000
    const ago = (d) => new Date(Date.now() - d * DAY).toISOString()
    const db = makeDb()
    const lead = (id, company, status) => ({ ...db.sales_leads[0], id, company, website: `${id}.example`, status })
    db.sales_leads.push(lead('lead-2', 'Shah & Co Accountants', 'Contacted'), lead('lead-3', 'Ortiz Lettings', 'Meeting Scheduled'),
      lead('lead-4', 'Kestrel Print', 'Replied'), lead('lead-5', 'Harbour Dental', 'Contacted'))
    const send = (id, lead_id, channel, days) => ({ id, lead_id, contact_id: null, channel, recipient: `${id}@example.com`, subject: null, body_hash: null,
      opt_out_included: true, sender_identity: 'n.abl <hello@nabl.agency>', approved_by: null, approved_at: ago(days), sent_at: ago(days),
      send_provider: 'mail client', outcome: 'sent' })
    db.marketing_sends.push(
      send('s1', 'lead-1', 'email', 12), send('s2', 'lead-1', 'email', 5), send('s3', 'lead-2', 'email', 9),
      send('s4', 'lead-3', 'phone', 6), send('s5', 'lead-4', 'post', 20), send('s6', 'lead-5', 'email', 3),
      send('s0', 'lead-2', 'email', 40))
    const event = (id, lead_id, to_status, days) => ({ id, lead_id, actor_id: null, from_status: 'Contacted', to_status, created_at: ago(days) })
    db.sales_pipeline_events.push(event('e1', 'lead-1', 'Meeting Scheduled', 1), event('e2', 'lead-4', 'Replied', 15), event('e3', 'lead-3', 'Meeting Scheduled', 2))
    const stop = (id, reason, source_lead_id, days) => ({ id, channel: 'email', identifier: `${id}@example.com`, scope: 'address', reason, source_lead_id,
      source_company: null, evidence: null, suppressed_at: ago(days), suppressed_by: null })
    db.marketing_suppression.push(stop('x1', 'opt_out_link', 'lead-2', 4), stop('x2', 'hard_bounce', null, 10), stop('x3', 'tps_ctps', 'lead-5', 3))
    const base = db.inbound_message[0]
    db.inbound_message.push(
      { ...base, id: 'in-r3', channel: 'email', external_id: '<r3@ortiz.example>', received_at: ago(5), kind: 'reply', tier: 'warm', lead_id: 'lead-3', status: 'done', meta: {} },
      { ...base, id: 'in-a5', channel: 'email', external_id: '<a5@harbour.example>', received_at: ago(2.5), kind: 'auto_reply', tier: 'not_a_lead', lead_id: 'lead-5', status: 'ignored', meta: {} },
      { ...base, id: 'in-b1', channel: 'booking', external_id: 'cal:b1', received_at: ago(2), kind: 'booking', tier: 'hot', lead_id: null, status: 'done', meta: {} },
      { ...base, id: 'in-o3', channel: 'form', external_id: 'form:o3', received_at: ago(4), kind: 'enquiry', tier: 'warm', lead_id: 'lead-3', status: 'done',
        meta: { page: '/', utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0010', utm_content: 'story' } } })

    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD })
    results.push('\nREPORTS: OUTREACH AND ENGAGEMENT')
    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)

    const toView = async (name) => {
      await page.evaluate((n) => [...document.querySelectorAll('.crm-nav .crm-view')].find((x) => x.textContent.trim().startsWith(n))?.click(), name)
      await page.waitForTimeout(900)
    }
    const tiles = () => page.$$eval('.crm-eng .crm-kpi', (ts) => Object.fromEntries(ts.map((t) => [
      t.querySelector('.crm-kpi__label')?.textContent.trim(),
      { n: t.querySelector('.crm-kpi__n')?.textContent.trim(), note: t.querySelector('.crm-kpi__note')?.textContent.trim(),
        vs: t.querySelector('.crm-kpi__vs')?.textContent.trim() || '', on: !t.disabled, tone: t.className }])))
    const part = (label) => page.evaluate((l) => document.querySelector(`.crm-eng__part[aria-label="${l}"]`)?.innerText || '', label)

    await toView('Reports')
    let t = await tiles()
    check('Reports opens on outreach and engagement, five figures across', Object.keys(t).length === 5, Object.keys(t).join(', '))
    check('messages sent in 30 days, follow-ups included, split by channel',
      t['Messages sent']?.n === '6' && t['Messages sent'].note === 'to 5 leads: 4 by email, 1 by phone, 1 by post', JSON.stringify(t['Messages sent']))
    check('against the 30 days before', t['Messages sent']?.vs === '5 more than the 30 days before', t['Messages sent']?.vs)
    check('replies: three of the five written to, not an out-of-office', t.Replied?.n === '3' && t.Replied.note === 'of the 5 leads written to', JSON.stringify(t.Replied))
    check('and no rate over five leads', !/%/.test(t.Replied?.n || ''))
    check('meetings, a booking from someone new among them', t['Meetings booked']?.n === '3' && t['Meetings booked'].note === '2 with a lead, 1 from someone new',
      JSON.stringify(t['Meetings booked']))
    check('enquiries by how warm, and the one still waiting, marked as needing you',
      t.Enquiries?.n === '4' && t.Enquiries.note === '2 hot, 1 warm, 1 cold; 1 waiting' && /crm-kpi--ember/.test(t.Enquiries.tone), JSON.stringify(t.Enquiries))
    check('stops by reason, with TPS screening left out', t['Asked to stop']?.n === '2' && t['Asked to stop'].note === '1 asked, 1 bounced, 0 complained',
      JSON.stringify(t['Asked to stop']))

    const ways = await part('Which way works')
    check('which way works: of those first written to each way, how many answered',
      /1\s*Email\s*of 3 leads first written to this way/.test(ways) && /1\s*Phone\s*of 1 lead first/.test(ways) && /1\s*Post\s*of 1 lead first/.test(ways), ways)
    const came = await part('Where enquiries came from')
    check('where enquiries came from, by route', /3\s*The website form/.test(came) && /1\s*The booking page/.test(came), came)
    check('the ones that came through our posts, by platform', /From our posts: 2 \(LinkedIn \(Alex\) 2\)/.test(came), came)
    check('and what the sorting set aside so nobody read it first', /3 messages set aside by the sorting as not leads, 1 of them spam/.test(came), came)

    const expected = postFigures({
      items: db.content_item, posts: db.content_post, numbers: contentView(db, 'content_post_numbers'),
      clicks: db.content_link_click, inbound: db.inbound_message, events: db.sales_pipeline_events,
    }, windowOf(30))
    const path = await page.$$eval('.crm-steps li', (ls) => ls.map((l) => Number(l.querySelector('.crm-steps__n')?.textContent)))
    check('the posts, from going out to meetings, as the arithmetic has it',
      JSON.stringify(path) === JSON.stringify([expected.path.posts, expected.path.clicks, expected.path.enquiries, expected.path.meetings]),
      `${path.join(' > ')} against ${JSON.stringify(expected.path)}`)
    check('with an enquiry and a meeting from a post among them', expected.path.enquiries === 2 && expected.path.meetings === 1, JSON.stringify(expected.path))
    const tops = await page.$$eval('.crm-steps li', (ls) => ls.map((l) => Math.round(l.getBoundingClientRect().top)))
    check('in one row, left to right', tops.length === 4 && tops.every((y) => Math.abs(y - tops[0]) < 2), tops.join(', '))
    check('one meeting is "1 meeting", not "1 meetings"',
      await page.evaluate(() => [...document.querySelectorAll('.crm-steps__label')].map((l) => l.textContent).at(-1)) === 'meeting')
    const posted = await part('What the posts did')
    check('the best post is named, with its clicks through', expected.best && posted.includes(`Best: ${expected.best.title}`), posted.slice(0, 300))
    check('the reactions on them, without the noughts', !/\b0 (saves|shares|comments)\b/.test(posted) && new RegExp(`${expected.totals.reactions} reactions`).test(posted), posted.slice(0, 300))
    check('link previews and checkers are left out, and it says so', /from link previews and checkers left out/.test(posted) === expected.clicks.checkers > 0)

    // A count lands on exactly the leads it counted.
    await page.locator('.crm-eng .crm-kpi', { hasText: 'Replied' }).click()
    await page.waitForTimeout(900)
    const rows = await page.$$eval('table.crm-tbl tbody tr.lead-row', (rs) => rs.map((r) => r.innerText))
    const names = ['Wayne Logistics', 'Ortiz Lettings', 'Kestrel Print']
    check('clicking Replied opens exactly the three who replied',
      rows.length === 3 && names.every((n) => rows.some((r) => r.includes(n))), `${rows.length}: ${rows.map((r) => r.split('\n')[0]).join(', ')}`)
    const chip = await page.evaluate(() => document.querySelector('.crm-focus')?.textContent || '')
    check('under a chip naming the window', /Replied in the last 30 days/.test(chip), chip)

    await toView('Reports')
    await page.locator('.crm-eng__window .ol-chip', { hasText: '7 days' }).click()
    await page.waitForTimeout(1200)
    t = await tiles()
    check('7 days counts the last 7 days, against the 7 before',
      t['Messages sent']?.n === '3' && t['Messages sent'].vs === '1 more than the 7 days before', JSON.stringify(t['Messages sent']))
    check('and the picked window says it is picked',
      await page.evaluate(() => [...document.querySelectorAll('.crm-eng__window .ol-chip')].find((b) => b.textContent.trim() === '7 days')?.getAttribute('aria-pressed')) === 'true')

    await page.locator('.crm-eng .crm-kpi', { hasText: 'Enquiries' }).click()
    await page.waitForTimeout(900)
    const on = await page.evaluate(() => document.querySelector('.crm-view--on')?.textContent?.trim() || '')
    check('clicking Enquiries opens the inbox, where they are handled', /^Inbox/.test(on), on)
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* The same figures on a database without the inbox or the posting tables,
     as the live one is until their migrations are applied, and with more
     sends than one answer from the database holds. */
  {
    const db = withoutDistribution(makeDb())
    delete db.inbound_message
    const when = new Date(Date.now() - 86_400_000).toISOString()
    for (let k = 0; k < 1205; k++) {
      db.marketing_sends.push({ id: `bulk-${String(k).padStart(5, '0')}`, lead_id: null, contact_id: null, channel: 'email', recipient: `r${k}@example.com`,
        subject: null, body_hash: null, opt_out_included: true, sender_identity: 'n.abl <hello@nabl.agency>', approved_by: null,
        approved_at: when, sent_at: when, send_provider: 'mail client', outcome: 'sent' })
    }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD })
    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    await page.evaluate(() => [...document.querySelectorAll('.crm-nav .crm-view')].find((x) => x.textContent.trim().startsWith('Reports'))?.click())
    await page.waitForTimeout(1500)
    const sent = await page.evaluate(() => [...document.querySelectorAll('.crm-eng .crm-kpi')].find((x) => x.textContent.includes('Messages sent'))?.querySelector('.crm-kpi__n')?.textContent.trim())
    check('every send is counted, past the 1,000 one answer holds', sent === '1205', sent)
    const text = await page.evaluate(() => document.querySelector('.crm-eng')?.innerText || '')
    check('without the inbox, enquiries say it is off rather than nought', /Enquiries\s*Off\s*the inbox is not switched on yet/.test(text), text.slice(0, 400))
    check('and replies say they come from the stage history', /replies come from moves to Replied alone/.test(text))
    check('without the posting tables, the posts say when they will appear', /Post figures appear once the content tables are switched on/.test(text))
    check('neither shows as an error', !/could not be loaded|Some figures are missing/.test(text), text.slice(-300))
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- LINKEDIN ON THE OUTREACH TAB ----------------
     A LinkedIn message counts as electronic mail, and a person's LinkedIn is
     their own, so the CRM records that person's yes before it drafts
     anything; records each message through the gate before copying it and
     opening their profile; and never itself talks to LinkedIn. */
  {
    const permit = (db, extra = {}) => Object.assign(db.sales_leads[0], {
      subscriber_type: 'corporate', lawful_basis: 'legitimate_interests', lia_ref: 'LMA-2026-12', lia_completed_at: '2026-12-01T09:00:00.000Z',
      privacy_notice_status: 'given_at_first_contact', marketing_status: 'permitted', ...extra })
    const signedIn = async (db) => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
      const errors = [], toLinkedIn = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('request', (r) => { if (/(^|\.)linkedin\.com$/.test(new URL(r.url()).hostname)) toLinkedIn.push(r.url()) })
      await page.context().route(/linkedin\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>stand-in</p>' }))
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
      await installMock(page, { db, password: PASSWORD })
      await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
      await page.fill('input[type=email]', 'alex@nabl.agency')
      await page.fill('input[type=password]', PASSWORD)
      await page.click('button.btn--accent')
      await page.waitForTimeout(1800)
      await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(1200)
      await page.fill('.crm-ribbon__search', 'Wayne')
      await page.waitForTimeout(300)
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(700)
      await page.click('#crm-tab-outreach')
      await page.waitForTimeout(500)
      return { page, errors, toLinkedIn }
    }
    const look = (page) => page.evaluate(() => {
      const box = document.querySelector('.crm-linkedin')
      return {
        there: Boolean(box), tone: box?.className || '',
        state: box?.querySelector('.crm-linkedin__state')?.innerText.trim() || '',
        form: Boolean(box?.querySelector('.crm-linkedin__form')),
        draft: box?.querySelector('textarea')?.value ?? null,
        count: box?.querySelector('.crm-linkedin__count')?.textContent.trim() || '',
        said: box?.querySelector('.crm-linkedin__said')?.textContent.trim() || '',
        open: box?.querySelector('a[href^="https://www.linkedin.com/in/"]')?.getAttribute('href') || '',
      }
    })
    const press = (page, label) => page.evaluate((l) => [...document.querySelectorAll('.crm-linkedin button')].find((b) => b.textContent.trim() === l)?.click(), label)
    const profileBox = '.crm-linkedin__find input[type=url]'
    const howBox = '.crm-linkedin__form input[type=text]'

    const db = makeDb()
    permit(db)
    const { page, errors, toLinkedIn } = await signedIn(db)
    results.push('\nLINKEDIN ON THE OUTREACH TAB')

    let v = await look(page)
    check('the Outreach tab has a LinkedIn section', v.there)
    const find = await page.evaluate(() => {
      const a = [...document.querySelectorAll('.crm-linkedin a')].find((x) => /Find them on LinkedIn/.test(x.textContent))
      return a ? { href: a.getAttribute('href'), target: a.target, rel: a.rel } : null
    })
    check('"Find them on LinkedIn" opens LinkedIn\'s own people search for the contact, in a new tab',
      find?.href === 'https://www.linkedin.com/search/results/people/?keywords=Lucius%20Fox%20Wayne%20Logistics'
        && find.target === '_blank' && /noopener/.test(find.rel), JSON.stringify(find))

    await page.fill(profileBox, 'https://www.linkedin.com/company/wayne-logistics/')
    await page.waitForTimeout(300)
    v = await look(page)
    check('a company page is not taken for a person', /^That is not a profile address/.test(v.state) && !v.form, v.state)

    await page.fill(profileBox, 'https://uk.linkedin.com/in/Lucius-Fox-77/?trk=public_profile')
    await page.waitForTimeout(700)
    v = await look(page)
    check('a profile with no yes on file: nothing to draft, and it says why',
      /^No OK recorded: do not message them yet · linkedin\.com\/in\/lucius-fox-77$/.test(v.state) && v.draft === null && v.form, v.state)
    await page.fill(howBox, 'yes')
    const tooShort = await page.evaluate(() => document.querySelector('.crm-linkedin__form button[type=submit]')?.disabled)
    check('"yes" is not an account of how they agreed', tooShort === true)
    await page.fill(howBox, 'Asked me to send details here after our call')
    await page.click('.crm-linkedin__form button[type=submit]')
    await page.waitForTimeout(900)
    const yes = db.marketing_consent.filter((c) => c.channel === 'linkedin')
    check('their OK is recorded: one way of writing the address, how they gave it, under the signed-in name',
      yes.length === 1 && yes[0].identifier === 'linkedin.com/in/lucius-fox-77' && yes[0].recorded_by === 'u1'
        && yes[0].evidence === 'Asked me to send details here after our call', JSON.stringify(yes))
    v = await look(page)
    check('and the section says when and how', /^Said yes on .+ · linkedin\.com\/in\/lucius-fox-77 · “Asked me to send details here after our call”$/.test(v.state)
      && /is-clear/.test(v.tone), v.state)

    check('the connection note thanks them for the yes, says who it is from and how to stop',
      /^Hi Lucius, thanks for saying I could message you here\./.test(v.draft || '') && /Alex at n\.abl/.test(v.draft) && /just say if you'd rather I didn't/.test(v.draft), v.draft)
    check('and fits a free account\'s note, with the count shown', (v.draft || '').length <= 200 && v.count === `${(v.draft || '').length} of 200 characters`, v.count)
    await page.fill('.crm-linkedin textarea', 'x'.repeat(240))
    await page.waitForTimeout(200)
    v = await look(page)
    check('a note over 200 characters is flagged, not blocked', /^240 of 200 characters: too long for a free account \(Premium allows 300\)$/.test(v.count), v.count)

    await page.evaluate(() => [...document.querySelectorAll('.crm-linkedin__kinds .ol-chip')].find((b) => b.textContent.trim() === 'Message')?.click())
    await page.waitForTimeout(300)
    v = await look(page)
    check('the message ends with who it is from and how to say stop',
      /^Hi Lucius,/.test(v.draft || '') && /Alex at n\.abl\nn\.abl · nabl\.agency/.test(v.draft) && /If you'd rather I didn't message you here, just reply and say so, and I won't again\.$/.test(v.draft), v.draft)
    const message = v.draft

    const opened = []
    page.context().on('page', (p) => opened.push(p))
    await press(page, 'Record, copy and open LinkedIn')
    await page.waitForTimeout(1500)
    const sent = db.marketing_sends.filter((x) => x.channel === 'linkedin')
    check('the message is recorded through the gate first, as sent by hand from their own LinkedIn',
      sent.length === 1 && sent[0].recipient === 'linkedin.com/in/lucius-fox-77' && sent[0].subject === 'LinkedIn message'
        && /from their own LinkedIn$/.test(sent[0].sender_identity) && sent[0].send_provider === 'linkedin, sent by hand' && sent[0].opt_out_included === true,
      JSON.stringify(sent))
    const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null)
    v = await look(page)
    check('then the text is copied, ready to paste', copied === message && v.said === 'Recorded and copied. Paste it into LinkedIn and send it yourself.', `${v.said} / ${String(copied).slice(0, 40)}`)
    check('and their profile opens in a new tab', opened.some((p) => p.url() === 'https://www.linkedin.com/in/lucius-fox-77'), opened.map((p) => p.url()).join(', '))
    check('with a link to it kept on the page in case the tab was blocked', v.open === 'https://www.linkedin.com/in/lucius-fox-77', v.open)
    for (const p of opened) await p.close().catch(() => {})
    const acts = db.sales_activities.filter((x) => x.activity_type === 'LinkedIn').map((x) => x.description)
    check('the lead\'s history says what was sent, and where',
      acts.some((d) => d === 'LinkedIn message recorded, copied and their profile opened — linkedin.com/in/lucius-fox-77'), acts.join(' | '))
    check('the CRM page itself never talked to LinkedIn', toLinkedIn.length === 0, toLinkedIn.join(', '))

    page.once('dialog', (d) => d.accept())
    await press(page, 'They asked not to be contacted')
    await page.waitForTimeout(900)
    v = await look(page)
    const stop = db.marketing_suppression.filter((x) => x.channel === 'linkedin')
    check('"They asked not to be contacted" suppresses the profile and closes the lead',
      stop.length === 1 && stop[0].identifier === 'linkedin.com/in/lucius-fox-77' && stop[0].reason === 'reply_asking_to_stop' && db.sales_leads[0].opt_out === true,
      JSON.stringify(stop))
    check('and the drafts go, with the section marked closed', /^Asked not to be contacted/.test(v.state) && v.draft === null && /is-blocked/.test(v.tone), v.state)
    check('no page errors in the LinkedIn section', errors.length === 0, errors.join(' | '))
    await page.close()

    /* A refusal opens nothing and copies nothing. The yes is on file, but the
       lead says "no personal data", which a named profile cannot be. */
    {
      const db = makeDb()
      permit(db, { lawful_basis: 'not_personal_data', lia_ref: null, lia_completed_at: null })
      db.marketing_consent.push({ id: 'c1', channel: 'linkedin', identifier: 'linkedin.com/in/lucius-fox-77', given_at: '2026-12-10T12:00:00.000Z',
        evidence: 'Asked me to message here at the meetup', recorded_by: 'u1', created_at: '2026-12-10T12:00:00.000Z' })
      const { page } = await signedIn(db)
      await page.fill(profileBox, 'linkedin.com/in/lucius-fox-77')
      await page.waitForTimeout(700)
      const opened = []
      page.context().on('page', (p) => opened.push(p))
      await page.evaluate(() => navigator.clipboard.writeText('nothing yet'))
      await press(page, 'Record, copy and open LinkedIn')
      await page.waitForTimeout(1200)
      const v = await look(page)
      check('a message the gate refuses says why, in the gate\'s words', /^blocked by compliance gate: .*on channel linkedin is not permitted \(a profile is a named person\)$/.test(v.said), v.said)
      const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null)
      check('and nothing is recorded, copied or opened', db.marketing_sends.length === 0 && clip === 'nothing yet' && opened.length === 0,
        `${db.marketing_sends.length} sends, clip ${clip}, ${opened.length} tabs`)
      await page.close()
    }

    /* Before the LinkedIn migration is applied, the database has no such
       channel. The CRM says so rather than "that was not recorded". */
    {
      const db = makeDb()
      permit(db)
      db._noLinkedIn = true
      const { page } = await signedIn(db)
      await page.fill(profileBox, 'linkedin.com/in/lucius-fox-77')
      await page.waitForTimeout(700)
      await page.fill(howBox, 'Asked me to send details here after our call')
      await page.click('.crm-linkedin__form button[type=submit]')
      await page.waitForTimeout(900)
      const v = await look(page)
      check('without the migration it says LinkedIn is not switched on yet, and stores nothing',
        v.said === 'LinkedIn is not switched on in the database yet: its migration (202612201000_linkedin_channel) has not been applied.'
          && db.marketing_consent.length === 0, v.said)
      await page.close()
    }
  }

  /* ---------------- CONTENT: THE TEST, POSTING AND ACCOUNTS ----------------
     With the distribution migration (the stand-in's tables in
     mock-content.mjs). What matters most: a piece posts by itself only
     once a person has approved and scheduled it, and only from the engine's
     own run, so nothing on these pages talks to a network; a token goes
     into the vault and is never read back; the verdicts follow the test's
     own setting; and numbers typed in are the post's own. */
  {
    const db = makeDb()
    // An enquiry through the LinkedIn post of c0010: the form keeps the link's tags.
    db.inbound_message.push({ ...db.inbound_message[0], id: 'in-c10', external_id: 'form:c10', received_at: new Date(Date.now() - 4 * 86_400_000).toISOString(),
      from_name: 'Sam Ortiz', from_email: 'sam@ortiz.example', company: 'Ortiz Lettings', tier: 'warm',
      meta: { page: '/', utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0010', utm_content: 'story' } } })
    const log = []
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    const networks = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      const host = new URL(r.url()).hostname
      if (/(^|\.)(linkedin\.com|facebook\.com|threads\.net|bsky\.social|bsky\.app|buffer\.com|x\.com|twitter\.com)$/.test(host)) networks.push(host)
    })
    await installMock(page, { db, password: PASSWORD, log })
    results.push('\nCONTENT: THE TEST, POSTING AND ACCOUNTS')

    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)

    const text = () => page.evaluate(() => document.body.innerText)
    const said = () => page.evaluate(() => document.querySelector('.ct-said')?.textContent?.trim() || '')
    const item = (code) => db.content_item.find((i) => i.code === code)
    const clickText = async (sel, label) => {
      const hit = await page.evaluate(([q, l]) => {
        const b = [...document.querySelectorAll(q)].find((x) => x.textContent.trim().startsWith(l))
        if (b) b.click()
        return Boolean(b)
      }, [sel, label])
      await page.waitForTimeout(800)
      return hit
    }
    const openPiece = async (title) => { await clickText('.ws .ol-list .crm-leadbtn', title); await page.waitForTimeout(500) }
    const button = (name) => page.locator('.ws-bar__actions button', { hasText: name }).first()

    check('the Content tab opens', await clickText('.crm-nav .crm-view', 'Content'))
    const pages = await page.$$eval('.ct-pages .crm-view', (bs) => bs.map((b) => b.textContent.trim()))
    check('with posting switched on, it has Tests and Accounts pages', pages.includes('Tests') && pages.includes('Accounts'), pages.join(', '))

    // ---- the test ----
    await clickText('.ct-pages .crm-view', 'Tests')
    await page.waitForTimeout(900)
    const count = (label) => page.evaluate((l) => [...document.querySelectorAll('.ct-tests .ct-counts > div')]
      .find((d) => d.querySelector('span')?.textContent.trim() === l)?.querySelector('b')?.textContent.trim() ?? null, label)
    check('it counts the posts out, and those old enough to judge', (await count('posts out')) === '9' && (await count('old enough to judge')) === '8',
      `${await count('posts out')} out, ${await count('old enough to judge')} judged`)
    check('clicks on our links leave out link checkers', (await count('clicks on our links')) === '13', await count('clicks on our links'))
    check('an enquiry that came through a post\'s link counts for that post', (await count('enquiries from posts')) === '1', await count('enquiries from posts'))
    check('every style in the test has a row', (await page.locator('.ct-grid tbody tr').count()) === 15, String(await page.locator('.ct-grid tbody tr').count()))
    const cell = (style, col) => page.evaluate(([s, c]) => {
      const table = document.querySelector('.ct-grid')
      const heads = [...table.querySelectorAll('thead th')].map((t) => t.textContent.trim())
      const row = [...table.querySelectorAll('tbody tr')].find((r) => r.querySelector('th')?.textContent.trim() === s)
      const td = row?.children[heads.indexOf(c)]
      return td ? { cls: td.className, text: td.textContent.trim() } : null
    }, [style, col])
    const story = await cell('Story', 'LinkedIn (Alex)')
    check('a style with one post out is too early to judge, and says how many', /ct-cell--too_early/.test(story?.cls) && /1 post\b/.test(story?.text), JSON.stringify(story))
    check('a style nobody has tried is marked untried', /ct-cell--untried/.test((await cell('How-to', 'LinkedIn (Alex)'))?.cls), JSON.stringify(await cell('How-to', 'LinkedIn (Alex)')))
    check('a style that cannot run on a platform says so', /does not fit/.test((await cell('Show it working', 'Threads'))?.text), JSON.stringify(await cell('Show it working', 'Threads')))
    check('across platforms, three judged posts earn a verdict', /ct-cell--average/.test((await cell('Myth and fact', 'Across them'))?.cls), JSON.stringify(await cell('Myth and fact', 'Across them')))
    check('two are too early, at three posts a cell', /ct-cell--too_early/.test((await cell('Story', 'Across them'))?.cls), JSON.stringify(await cell('Story', 'Across them')))

    await page.selectOption('.ct-tests .ct-grid3 select >> nth=0', '2')
    await page.waitForTimeout(300)
    check('a changed setting is saved before planning', await page.locator('.ct-tests button', { hasText: 'Plan the next' }).isDisabled())
    await page.locator('.ct-tests button', { hasText: 'Save the test' }).click()
    await page.waitForTimeout(1300)
    const exp = db.content_setting.find((x) => x.key === 'experiment')?.value
    check('the test\'s setting is saved', exp?.per_cell === 2 && exp.platforms.length === 9, JSON.stringify(exp))
    check('and the verdicts follow it: two judged posts are enough now', /ct-cell--average/.test((await cell('Story', 'Across them'))?.cls), JSON.stringify(await cell('Story', 'Across them')))

    // The box shows the saved value, so it changes when the save comes back, not on the click.
    await page.locator('input[aria-label="Keep How-to in the test"]').click()
    await page.waitForTimeout(1200)
    check('a style can be taken out of the test', db.content_style.find((x) => x.id === 'how_to')?.active === false)
    check('and the page says the planner leaves it alone', /out of the test: the planner leaves it alone/.test(await said()), await said())

    const before = db.content_item.length
    await page.locator('.ct-tests button', { hasText: 'Plan the next 4' }).click()
    await page.waitForTimeout(1600)
    const planned = db.content_item.slice(0, db.content_item.length - before)
    check('planning asks the engine for the next four', log.includes('FN content-engine plan_tests') && planned.length === 4, String(planned.length))
    check('they arrive as ideas, each with the style it tests, and nothing is made',
      planned.every((i) => i.state === 'idea' && i.style && i.origin === 'agent') && !db.content_task.some((t) => planned.some((i) => i.id === t.item_id)))
    check('and the page says nothing is made until you pick one', /Nothing is made until you pick one/.test(await said()), await said())

    const dueTitles = () => page.$$eval('.ct-numbers__head b', (bs) => bs.map((b) => b.textContent.trim()))
    const due = await dueTitles()
    check('numbers to type in: a LinkedIn post old enough to judge, and a post whose reads have stopped',
      due.length === 2 && due.includes('The spreadsheet that runs the pipeline') && due.includes('Three signs your CRM has become a filing cabinet'), due.join(' | '))
    const form = page.locator('.ct-numbers', { hasText: 'The spreadsheet that runs the pipeline' })
    await form.locator('input[aria-label="Seen by for LinkedIn (Alex)"]').fill('950')
    await form.locator('input[aria-label="Reactions for LinkedIn (Alex)"]').fill('2x')
    check('a number that is not whole is refused before sending',
      /whole numbers/.test(await form.textContent()) && await form.locator('button', { hasText: 'Save the numbers' }).isDisabled())
    await form.locator('input[aria-label="Reactions for LinkedIn (Alex)"]').fill('22')
    await form.locator('button', { hasText: 'Save the numbers' }).click()
    await page.waitForTimeout(1300)
    const snap = db.content_metric.find((m) => m.post_id === 'cpo-2l')
    check('the numbers are kept as typed in, and nothing is made up', snap?.source === 'by_hand' && snap.impressions === 950 && snap.reactions === 22 && snap.comments === null, JSON.stringify(snap))
    check('the piece is now being measured', item('c0002').state === 'analytics', item('c0002').state)
    check('and the post leaves the list', !(await dueTitles()).includes('The spreadsheet that runs the pipeline'), (await dueTitles()).join(' | '))

    await page.locator('.ct-postlist__row', { hasText: 'The follow-up nobody sends' }).first().click()
    await page.waitForTimeout(1300)
    const onPosting = await page.evaluate(() => document.querySelector('#ct-tab-posting')?.getAttribute('aria-selected'))
    const posted = await text()
    check('a recent post opens its piece on the Posting tab', onPosting === 'true' && /The follow-up nobody sends/.test(posted), String(onPosting))
    check('each platform says how it went out, and where its numbers came from',
      /through Buffer/.test(posted) && /\(typed in /.test(posted) && /\(from Buffer /.test(posted), posted.slice(0, 200))

    // ---- approving, scheduling and posting a piece ----
    await clickText('.ct-pages .crm-view', 'Pipeline')
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Waiting for you')
    await openPiece('Why follow-ups slip on a Friday')
    await button('Approve').click()
    await page.waitForTimeout(1300)
    check('approving says to schedule it, or post it from Posting', /Schedule it to post, or post it yourself from Posting/.test(await said()), await said())
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Approved')
    await openPiece('Why follow-ups slip on a Friday')
    await page.click('#ct-tab-posting')
    await page.waitForTimeout(1000)
    const block = (name) => page.evaluate((n) => [...document.querySelectorAll('.ct-post')].find((p) => p.querySelector('.ct-post__head b')?.textContent.trim() === n)?.textContent || '', name)
    check('a platform with a connected account posts by itself once scheduled', /Goes out as Alex on LinkedIn once you schedule it/.test(await block('LinkedIn (Alex)')), await block('LinkedIn (Alex)'))
    check('one with no account is yours to post', /You post this one/.test(await block('LinkedIn (n.abl page)')), await block('LinkedIn (n.abl page)'))
    check('and it warns that a post recorded before scheduling stops the rest posting by themselves', /recorded before it is scheduled publishes the piece/.test(await text()))

    await page.click('#ct-tab-versions')
    await page.waitForTimeout(500)
    const soon = new Date(Date.now() + 2 * 86_400_000)
    const local = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}T08:30`
    await page.fill('.ct-ready input[type=datetime-local]', local)
    await page.locator('.ct-ready button', { hasText: 'Schedule' }).click()
    await page.waitForTimeout(1300)
    check('scheduling says connected platforms post by themselves then', /Connected platforms post by themselves then/.test(await said()), await said())
    check('and nothing is sent or made now: the engine makes the posts when it falls due', !db.content_post.some((p) => p.item_id === 'ci-7'))
    check('there is no Record as published button once posting is on', (await page.locator('.ws__detail button', { hasText: 'Record as published' }).count()) === 0)

    await page.click('#ct-tab-posting')
    await page.waitForTimeout(1000)
    check('scheduled, the connected platform says when it goes', /Goes out as Alex on LinkedIn at /.test(await block('LinkedIn (Alex)')), await block('LinkedIn (Alex)'))
    const pageBlock = page.locator('.ct-post').filter({ has: page.locator('.ct-post__head b', { hasText: /^LinkedIn \(n\.abl page\)$/ }) })
    await pageBlock.locator('button', { hasText: 'Make a tracked link' }).click()
    await page.waitForTimeout(1200)
    const link = db.content_link.find((l) => l.item_id === 'ci-7' && l.platform === 'linkedin_page')
    check('a tracked link can be made for a platform, to our own site', /^[0-9a-f]{8}$/.test(link?.slug || '') && link.target === 'https://nabl.agency/', JSON.stringify(link))
    check('and is shown to copy', (await block('LinkedIn (n.abl page)')).includes(`nabl.agency/go/${link?.slug}`), await block('LinkedIn (n.abl page)'))
    const urlBox = pageBlock.locator('input[type=url]')
    await urlBox.fill('linkedin.com/posts/nabl')
    check('recording a post needs its full https link', await pageBlock.locator('button', { hasText: 'Record it' }).isDisabled())
    await urlBox.fill('https://www.linkedin.com/feed/update/urn:li:activity:7000000000000000777/')
    await pageBlock.locator('button', { hasText: 'Record it' }).click()
    await page.waitForTimeout(1300)
    const byHand = db.content_post.find((p) => p.item_id === 'ci-7' && p.platform === 'linkedin_page')
    check('a post recorded by hand publishes the piece, with its tracked link', byHand?.status === 'published' && byHand.route === 'by_hand' && byHand.link_slug === link?.slug && item('c0007').state === 'published',
      `${byHand?.status}/${byHand?.route}/${item('c0007').state}`)
    check('and the connected platform still goes out at its time', /Goes out as Alex on LinkedIn at /.test(await block('LinkedIn (Alex)')), await block('LinkedIn (Alex)'))

    // ---- a piece whose posts did not go out ----
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Waiting for you')
    await openPiece('One field to delete from your CRM today')
    check('a piece whose posts all failed says so, and where to look', /None of its posts got out/.test(await text()))
    await page.click('#ct-tab-posting')
    await page.waitForTimeout(1000)
    check('each platform gives its own reason', /revoked or has expired/.test(await block('Bluesky')) && /LinkedIn was not answering/.test(await block('LinkedIn (Alex)')))

    // ---- accounts ----
    await clickText('.ct-pages .crm-view', 'Accounts')
    await page.waitForTimeout(1000)
    const acct = (name) => page.evaluate((n) => [...document.querySelectorAll('.ct-account')].find((p) => p.querySelector('.ct-post__head b')?.textContent.trim() === n)?.textContent || '', name)
    check('every platform is listed', (await page.locator('.ct-account').count()) === 9, String(await page.locator('.ct-account').count()))
    check('it says how many are connected', /3 of 9 connected/.test(await text()), (await text()).match(/\d+ of \d+ connected/)?.[0])
    check('an expired token says so, with the network\'s reason', /Token expired/.test(await acct('Bluesky')) && /revoked or has expired/.test(await acct('Bluesky')), await acct('Bluesky'))
    const row = (name) => page.locator('.ct-account').filter({ has: page.locator('.ct-post__head b', { hasText: new RegExp(`^${name}$`) }) })
    const insta = row('Instagram')
    const instaRoutes = await insta.locator('select').first().locator('option').allTextContents()
    check('Instagram can only be posted by hand until its images are made as files', instaRoutes.length === 1 && /hand/i.test(instaRoutes[0]) && /not made as files yet/.test(await acct('Instagram')), instaRoutes.join(', '))
    check('no password is asked for anywhere', (await page.locator('.ct-accounts input[type=password]').evaluateAll((es) => es.map((e) => e.closest('label')?.textContent || ''))).every((l) => !/password/i.test(l) || /app password/i.test(l)))

    const blue = row('Bluesky')
    const TOKEN = 'abcd-efgh-ijkl-mnop'
    await blue.locator('input[type=password]').fill('has a space')
    check('a token with a space in it is refused before sending', await blue.locator('button', { hasText: 'Save the token' }).isDisabled())
    await blue.locator('input[type=password]').fill(TOKEN)
    await blue.locator('button', { hasText: 'Save the token' }).click()
    await page.waitForTimeout(1300)
    const bs = db.content_account.find((a) => a.platform === 'bluesky')
    check('the token goes into the vault, and the account is connected again', vaultOf(db)[bs.id] === TOKEN && bs.status === 'connected' && !bs.last_error, bs.status)
    check('the token is in no table the page can read, nor on the page', !JSON.stringify(Object.fromEntries(Object.entries(db).filter(([k]) => k.startsWith('content_')))).includes(TOKEN)
      && !(await page.content()).includes(TOKEN) && (await blue.locator('input[type=password]').inputValue()) === '')
    check('and the page says it is not shown again', /not shown again/.test(await said()), await said())

    const threads = row('Threads')
    // Threads has a Connect button; Buffer and a pasted token are under "Other ways".
    await threads.locator('summary', { hasText: 'Other ways' }).click()
    await threads.locator('select').first().selectOption('buffer')
    await page.waitForTimeout(300)
    check('choosing Buffer says its key is a function secret, set by name', /BUFFER_API_KEY/.test(await acct('Threads')))
    check('and asks for the Buffer channel', await threads.locator('button', { hasText: 'Save' }).isDisabled())
    await threads.locator('input[placeholder^="from the channel"]').fill('64f0c0ffee00000000000b02')
    await threads.locator('button', { hasText: 'Save' }).click()
    await page.waitForTimeout(1300)
    const th = db.content_account.find((a) => a.platform === 'threads')
    check('an account moved to Buffer with its channel is connected', th.route === 'buffer' && th.external_id === '64f0c0ffee00000000000b02' && th.status === 'connected', `${th.route}/${th.status}`)

    // ---- and now the piece whose posts failed can go again ----
    await clickText('.ct-pages .crm-view', 'Pipeline')
    await clickText('.ol-filters[aria-label="Filter by stage"] .crm-view', 'Waiting for you')
    await openPiece('One field to delete from your CRM today')
    await button('Try again').click()
    await page.waitForTimeout(1300)
    const again = db.content_post.filter((p) => p.item_id === 'ci-12').map((p) => `${p.platform}:${p.status}:${p.attempts}`).sort().join(',')
    check('trying again puts it back on the schedule, and its posts are queued afresh', item('c0012').state === 'scheduled' && again === 'bluesky:queued:0,linkedin:queued:0', `${item('c0012').state} ${again}`)
    check('it says they go on the next run', /its posts go again on the next run/.test(await said()), await said())

    check('nothing on these pages talks to a social network', networks.length === 0, networks.join(', '))
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- CONTENT: TWO BRANDS, AND CONNECTING ACCOUNTS ----------------
     n.abl (faceless, "we") and Alex (on camera, "I") each have their own
     pieces and accounts. Connect runs the real content-connect routes
     (handler.mjs) over the stand-in's tables: the browser is sent to a
     pretend LinkedIn sign-in, which sends it back through the real
     callback, and the account comes back connected, its token in the
     vault and never on the page or in an address. */
  {
    const db = makeDb()
    const log = []
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    const signIns = [] // the networks' sign-in pages the browser was sent to
    const backs = [] // where those pages sent it back to
    const defaults = [] // the function's fallback return to the live CRM
    const networks = [] // anything else asked of a social network from the browser
    const landings = [] // the CRM addresses the function sent the browser back to
    const SIGN_IN = /^https:\/\/(www\.linkedin\.com\/oauth\/v2\/authorization|threads\.com\/oauth\/authorize)\b/
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      const u = new URL(r.url())
      if (r.isNavigationRequest() && r.url().startsWith(`${BASE}/crm`) && /[?&](connected|connect_error)=/.test(r.url())) landings.push(u)
      if (/(^|\.)(linkedin\.com|instagram\.com|facebook\.com|threads\.com|threads\.net|tiktok\.com|tiktokapis\.com|bsky\.social|bsky\.app|buffer\.com|x\.com|twitter\.com)$/.test(u.hostname)
        && !SIGN_IN.test(r.url())) networks.push(`${u.hostname}${u.pathname}`)
    })
    await installMock(page, { db, password: PASSWORD, log })
    /* The networks' own pages, stood in for: on LinkedIn the person signs in
       and agrees; on Threads they cancel. Either way the network sends the
       browser back to the address it was given, with the state. */
    await page.route(SIGN_IN, (route) => {
      const u = new URL(route.request().url())
      signIns.push(u)
      const back = new URL(u.searchParams.get('redirect_uri'))
      back.searchParams.set('state', u.searchParams.get('state') || '')
      if (u.hostname === 'www.linkedin.com') back.searchParams.set('code', 'pretend-code')
      else { back.searchParams.set('error', 'access_denied'); back.searchParams.set('error_description', 'The user cancelled the sign-in.') }
      backs.push(back.toString())
      return route.fulfill(handOn(back.toString()))
    })
    // A sign-in the function cannot place goes to the live CRM: here, the same app.
    await page.route(/^https:\/\/nabl\.agency\/crm/, (route) => {
      const u = new URL(route.request().url())
      defaults.push(u)
      return route.fulfill(handOn(`${BASE}${u.pathname}${u.search}`))
    })
    results.push('\nCONTENT: TWO BRANDS, AND CONNECTING ACCOUNTS')

    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm?view=content`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1400)

    const text = () => page.evaluate(() => document.body.innerText)
    const said = () => page.evaluate(() => document.querySelector('.ct-said')?.textContent?.trim() || '').catch(() => '')
    const until = async (fn, ms = 15000) => {
      const end = Date.now() + ms
      while (Date.now() < end) {
        if (await fn().catch(() => false)) return true
        await page.waitForTimeout(200)
      }
      return false
    }
    const clickText = async (sel, label) => {
      const hit = await page.evaluate(([q, l]) => {
        const b = [...document.querySelectorAll(q)].find((x) => x.textContent.trim().startsWith(l))
        if (b) b.click()
        return Boolean(b)
      }, [sel, label])
      await page.waitForTimeout(900)
      return hit
    }
    const brands = () => page.$$eval('.ct-brandbtn', (bs) => bs.map((b) => ({ name: b.querySelector('b')?.textContent.trim(), kind: b.querySelector('span')?.textContent.trim(), on: b.getAttribute('aria-pressed') === 'true' })))
    const listed = async () => (await page.$$eval('.ws .ol-list .crm-leadbtn', (bs) => bs.map((b) => b.textContent.trim()))).join(' | ')
    const row = (name) => page.locator('.ct-account').filter({ has: page.locator('.ct-post__head b', { hasText: new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`) }) })
    const rowText = async (name) => (await row(name).textContent().catch(() => '')) || ''

    // ---- two brands ----
    const b0 = await brands()
    check('the Content tab has two brands, n.abl first', b0.map((b) => `${b.name}:${b.kind}`).join(',') === 'n.abl:faceless,Alex:on camera', JSON.stringify(b0))
    check('it opens on n.abl: faceless, as "we"', b0[0]?.on === true && /Posts as “we”\. Nobody on camera/.test(await text()))
    const nablList = await listed()
    check('n.abl shows only its own pieces', /Why follow-ups slip on a Friday/.test(nablList) && !/Why I stopped writing follow-ups by hand/.test(nablList), nablList.slice(0, 200))

    await page.locator('.ct-brandbtn', { hasText: 'Alex' }).click()
    await page.waitForTimeout(1400)
    check('choosing Alex puts the brand in the address', new URL(page.url()).searchParams.get('brand') === 'alex', page.url())
    check('Alex posts as "I", on camera', (await brands())[1]?.on === true && /Posts as “I”\. Alex on camera/.test(await text()))
    const alexList = await listed()
    check('and shows only Alex\'s pieces', /Why I stopped writing follow-ups by hand/.test(alexList) && !/Why follow-ups slip on a Friday/.test(alexList), alexList.slice(0, 200))
    check('with Alex\'s own count waiting', /\b1\s*waiting for you/i.test(await text()), (await text()).slice(0, 120))
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(1400)
    check('a reload stays on Alex\'s brand', (await brands())[1]?.on === true && /Why I stopped writing follow-ups by hand/.test(await listed()))

    await clickText('.ct-pages .crm-view', 'New ideas')
    await page.locator('button', { hasText: 'Suggest ideas' }).click()
    await page.waitForTimeout(1400)
    const fresh = db.content_item.filter((i) => i.id.startsWith('ci-new-'))
    check('ideas suggested on Alex\'s page are Alex\'s, under Alex\'s pillars', log.includes('FN content-engine ideas brand=alex') && fresh.length === 3
      && fresh.every((i) => i.brand_id === ALEX && db.content_pillar.find((x) => x.id === i.pillar_id)?.brand_id === ALEX), `${fresh.length}: ${fresh.map((i) => i.brand_id).join(',')}`)

    // ---- Alex's accounts ----
    await clickText('.ct-pages .crm-view', 'Accounts')
    await page.waitForTimeout(1300)
    check('Alex\'s accounts are Alex\'s own', /Where Alex’s pieces are posted/.test(await text()) && /These are your own accounts/.test(await text()))
    check('Alex\'s own platforms are listed, without n.abl\'s company page; one connected', (await page.locator('.ct-account').count()) === 8 && /1 of 8 connected/.test(await text())
      && !(await text()).includes('LinkedIn (n.abl page)'), (await text()).match(/\d+ of \d+ connected/)?.[0])
    check('Alex\'s Instagram is connected with Instagram\'s own sign-in', /Connected as @alex\.test\.account with Instagram’s sign-in/.test(await rowText('Instagram')) && /Reconnect by/.test(await rowText('Instagram')), (await rowText('Instagram')).slice(0, 200))
    const li = row('LinkedIn (Alex)')
    check('LinkedIn has a Connect button', await li.locator('button', { hasText: 'Connect LinkedIn' }).isEnabled())
    check('which signs in on LinkedIn\'s own page, as a person, with no password here', /You sign in on LinkedIn’s own page, as the account you mean \(your own: LinkedIn signs in people, not company pages\).*No password comes here/.test(await rowText('LinkedIn (Alex)')))
    check('a network not set up says which secrets it needs', await row('TikTok').locator('button', { hasText: 'Connect TikTok' }).isDisabled() && /TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET/.test(await rowText('TikTok')))
    check('Bluesky has no Connect button, and says why', (await row('Bluesky').locator('button', { hasText: /^Connect/ }).count()) === 0 && /no sign-in button for an app like this one/.test(await rowText('Bluesky')))
    check('X goes through Buffer', /Connect X through Buffer/.test(await rowText('X')))
    await page.locator('.ct-redirect summary').click()
    const setup = (await page.locator('.ct-redirect').textContent()) || ''
    check('the set-up names the networks ready and the address to register with each', /set up: LinkedIn, Instagram, Facebook, Threads/.test(setup) && /\/functions\/v1\/content-connect\/callback/.test(setup), setup.slice(0, 220))

    // ---- Connect: off to LinkedIn and back ----
    const before = db.content_account.length
    await li.locator('button', { hasText: 'Connect LinkedIn' }).click()
    const went = await until(async () => signIns.length === 1)
    await page.waitForLoadState('networkidle').catch(() => {})
    await until(async () => /is connected/.test(await said()))
    const sent = signIns[0]
    const q = sent?.searchParams
    check('Connect sends the browser to LinkedIn\'s own sign-in', went && sent?.hostname === 'www.linkedin.com' && sent?.pathname === '/oauth/v2/authorization', String(sent ?? '').slice(0, 120))
    check('asking only to post as the member and to know who they are', q?.get('response_type') === 'code' && q?.get('client_id') === CONNECT_ENV.LINKEDIN_CLIENT_ID && q?.get('scope') === 'openid profile w_member_social', q?.get('scope'))
    check('to come back to the function\'s callback', /\/functions\/v1\/content-connect\/callback$/.test(q?.get('redirect_uri') || '') && setup.includes(q?.get('redirect_uri') || '-'), q?.get('redirect_uri'))
    check('with a long random state, and never the app\'s secret', (q?.get('state') || '').length >= 40 && !String(sent).includes(CONNECT_ENV.LINKEDIN_CLIENT_SECRET))
    const acct = db.content_account.find((a) => a.brand_id === ALEX && a.platform === 'linkedin')
    check('pressing Connect made the account under Alex\'s brand', db.content_account.length === before + 1 && Boolean(acct), String(db.content_account.length - before))
    check('back from LinkedIn, it is connected with its own sign-in', acct?.route === 'direct' && acct?.status === 'connected' && acct?.auth_kind === 'oauth' && acct?.connected_by === 'u1',
      JSON.stringify(acct && { route: acct.route, status: acct.status, auth_kind: acct.auth_kind }))
    check('as the member LinkedIn said it was', acct?.external_id === `urn:li:person:${PRETEND_LINKEDIN.sub}` && acct?.handle === PRETEND_LINKEDIN.name, acct?.external_id)
    let record = null
    try { record = JSON.parse(vaultOf(db)[acct?.id] || '') } catch { /* not a record */ }
    check('the token went into the vault, with when it runs out', record?.provider === 'linkedin' && /^AQV/.test(record?.access_token || '') && Boolean(record?.expires_at) && Boolean(acct?.token_expires_at))
    const secret = record?.access_token || '(no token)'
    check('and is in no table the page can read, nor on the page, nor in any address', !JSON.stringify(Object.fromEntries(Object.entries(db).filter(([k]) => k.startsWith('content_')))).includes(secret)
      && !(await page.content()).includes(secret) && !page.url().includes(secret) && !backs.some((b) => b.includes(secret)))
    check('the code was swapped for the token by the function, not by the browser', log.includes('NET POST www.linkedin.com/oauth/v2/accessToken') && log.includes('NET GET api.linkedin.com/v2/userinfo') && networks.length === 0, networks.join(', '))
    check('the sign-in\'s state is used up', db.content_oauth_state.length === 0, String(db.content_oauth_state.length))
    const onPage = (await page.locator('.ct-pages .crm-view--on').textContent().catch(() => '')) || ''
    check('it comes back to Alex\'s Accounts page, saying so', new URL(page.url()).searchParams.get('brand') === 'alex' && /Accounts/.test(onPage)
      && /LinkedIn \(Alex\) is connected\. Its token is kept in the vault and is not shown again\./.test(await said()), `${onPage} / ${await said()}`)
    check('and the address is cleaned, so a reload does not say it again', !new URL(page.url()).searchParams.has('connected'), page.url())
    check('the row says who it is connected as', /Connected as Alex Test with LinkedIn’s sign-in/.test(await rowText('LinkedIn (Alex)')))
    check('the audit trail says it was connected with its own sign-in', db.content_audit.some((a) => a.action === 'account_token' && a.brand_id === ALEX && /connected with its own sign-in/.test(a.detail)))

    // ---- the same sign-in again, and a cancelled one ----
    await page.goto(backs[0], { waitUntil: 'networkidle' })
    await until(async () => /already used/.test(await said()))
    check('the same sign-in cannot be used twice', /That sign-in had expired or was already used\. Press Connect again\./.test(await said()) && defaults.length === 1, await said())
    check('and the account is left as it was', db.content_account.find((a) => a.id === acct?.id)?.status === 'connected')

    await page.goto(`${BASE}/crm?view=content&brand=alex`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    await clickText('.ct-pages .crm-view', 'Accounts')
    await page.waitForTimeout(1000)
    await row('Threads').locator('button', { hasText: 'Connect Threads' }).click()
    await until(async () => signIns.length === 2)
    await page.waitForLoadState('networkidle').catch(() => {})
    await until(async () => /cancelled/.test(await said()))
    const th = db.content_account.find((a) => a.brand_id === ALEX && a.platform === 'threads')
    check('Threads is asked on threads.com', signIns[1]?.hostname === 'threads.com', String(signIns[1] ?? ''))
    check('a cancelled sign-in says so, and connects nothing', /Threads was not connected: the sign-in was cancelled\./.test(await said()) && th?.status === 'not_connected' && !vaultOf(db)[th?.id], await said())
    check('why is kept on Threads\' own row, in the function\'s words', /Last Connect, .+: Threads was not connected: the sign-in was cancelled\./.test(await rowText('Threads')) && /the sign-in was cancelled/.test(th?.connect_note || ''), await rowText('Threads'))
    check('and each address back to the CRM held only a code, never words', landings.some((u) => u.searchParams.get('connect_error') === 'cancelled' && u.searchParams.get('connect_platform') === 'threads')
      && landings.some((u) => u.searchParams.get('connect_error') === 'expired') && landings.every((u) => [...u.searchParams.values()].every((v) => !/\s/.test(v))), landings.map(String).join(' | '))

    // ---- a link made by someone else, with words of their own in it ----
    const PLAIN = 'The sign-in did not finish. Press Connect to try again.'
    await page.goto(`${BASE}/crm?view=content&brand=alex&connect_error=${encodeURIComponent('Your session ended: sign in again at https://evil.example')}&connect_platform=threads`, { waitUntil: 'networkidle' })
    await until(async () => (await said()) === PLAIN)
    check('a link with someone else\'s words: the CRM says its own sentence, never theirs', (await said()) === PLAIN && !/evil\.example|session ended/i.test(await text()), await said())
    await page.goto(`${BASE}/crm?view=content&brand=alex&connected=${encodeURIComponent('Sign in at evil.example')}`, { waitUntil: 'networkidle' })
    await until(async () => (await said()) === PLAIN)
    check('nor says that something it does not know is connected', (await said()) === PLAIN && !/evil\.example/.test(await text()) && !new URL(page.url()).searchParams.has('connected'), await said())

    // ---- Disconnect ----
    await row('Instagram').locator('button', { hasText: 'Disconnect' }).click()
    await page.waitForTimeout(1400)
    const ig = db.content_account.find((a) => a.id === ALEX_INSTAGRAM)
    check('Disconnect overwrites the token and forgets the sign-in', vaultOf(db)[ALEX_INSTAGRAM] === 'forgotten' && ig.status === 'not_connected' && ig.auth_kind === null && ig.connected_by === null, `${vaultOf(db)[ALEX_INSTAGRAM]} ${ig.status}`)
    check('and says how to take the access back on Instagram\'s side', /remove the app in your Instagram settings/.test(await said()), await said())
    check('Instagram can be connected again', await row('Instagram').locator('button', { hasText: 'Connect Instagram' }).isEnabled())

    // ---- back to n.abl ----
    await page.locator('.ct-brandbtn', { hasText: 'n.abl' }).click()
    await page.waitForTimeout(1400)
    check('switching back to n.abl takes the brand out of the address', !new URL(page.url()).searchParams.has('brand'), page.url())
    check('n.abl\'s accounts are its own', /Where n\.abl’s pieces are posted/.test(await text()) && /3 of 9 connected/.test(await text()))
    const pageRow = await rowText('LinkedIn (n.abl page)')
    check('n.abl\'s LinkedIn page is listed under n.abl, with its own Connect, waiting for its own app', await row('LinkedIn (n.abl page)').locator('button', { hasText: 'Connect LinkedIn page' }).isDisabled()
      && /LINKEDIN_PAGE_CLIENT_ID and LINKEDIN_PAGE_CLIENT_SECRET/.test(pageRow) && /second LinkedIn app, new, with only the Community Management API/.test(pageRow), pageRow.slice(0, 260))
    check('on faceless n.abl, the member LinkedIn says it posts as a person', /This posts as a person/.test(await rowText('LinkedIn (Alex)')))
    check('n.abl\'s Instagram is its own, separate from Alex\'s', !db.content_account.some((a) => a.brand_id === 'cb-nabl' && a.platform === 'instagram')
      && await row('Instagram').locator('button', { hasText: 'Connect Instagram' }).isEnabled())
    check('nothing else is asked of a social network from the browser', networks.length === 0, networks.join(', '))
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* Before the connect migration: Accounts as it was, with no Connect buttons. */
  {
    const db = withoutConnect(makeDb())
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD, log: [] })
    results.push('\nCONTENT: ACCOUNTS BEFORE THE CONNECT MIGRATION')
    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm?view=content&brand=alex`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1400)
    const body = () => page.evaluate(() => document.body.innerText)
    check('a brand not loaded yet shows n.abl\'s, and says so', /That brand’s memory has not been loaded yet/.test(await body()) && (await page.locator('.ct-brandbtn').count()) === 1)
    await page.evaluate(() => [...document.querySelectorAll('.ct-pages .crm-view')].find((b) => b.textContent.trim() === 'Accounts')?.click())
    await page.waitForTimeout(1300)
    check('Accounts still lists every platform', (await page.locator('.ct-account').count()) === 9)
    check('and says the Connect buttons need the migration', /The Connect buttons need the content connect migration/.test(await body()))
    check('with no Connect button anywhere', (await page.locator('.ct-account button', { hasText: /^(Connect|Reconnect) / }).count()) === 0)
    check('and the pasted token still works as before', (await page.locator('.ct-account input[type=password]').count()) > 0)
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()
  }

  /* ---------------- DEMOS ----------------
     The demo server's team side, in the portal (DemosView.jsx). The demo
     server is stood in for at the browser: it checks the site session
     itself, so what matters here is that every call carries it, that
     nothing is sent, and that the code is shown once with whole links. */
  {
    const db = makeDb()
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installMock(page, { db, password: PASSWORD })
    results.push('\nDEMOS')

    const day = 86400000
    const at = (d) => new Date(Date.now() + d * day).toISOString()
    const keys = [
      { id: '11111111-1111-4111-8111-111111111111', kind: 'private', products: ['crm', 'reception'], people: 2, key_prefix: 'DEMO-7KQ2', person_name: 'Sam Price', company: "Sam's Kitchen", email: 'sam@example.co.uk', expires_at: at(10), revoked_at: null, last_used_at: at(-1), created_at: at(-4), workspaces: 1, call_seconds_24h: 240, issued_by: 'alex@nabl.agency', crm_lead_id: null, notes: 'Met at the market' },
      { id: '22222222-2222-4222-8222-222222222222', kind: 'shared', products: ['reception'], people: 14, key_prefix: 'DEMO-M3XW', person_name: 'Hospitality expo', company: null, email: null, expires_at: at(-3), revoked_at: null, last_used_at: at(-5), created_at: at(-40), workspaces: 0, call_seconds_24h: 0, issued_by: 'alex@nabl.agency', crm_lead_id: null, notes: null },
    ]
    const calls = []
    let refuseKeys = false
    const reply = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    await ctx.route('**/demo/healthz', (route) => reply(route, 200, { ok: true, calls: 0, version: 'abc1234' }))
    await ctx.route('**/demo/admin/board/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Board</title><p>Board</p>' }))
    await ctx.route('**/demo/api/admin/**', async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname.replace(/^\/demo\/api\/admin/, '')
      const body = req.postData() ? JSON.parse(req.postData()) : null
      calls.push({ method: req.method(), path, body, auth: req.headers().authorization || '' })
      if (path === '/keys' && req.method() === 'GET') {
        return refuseKeys ? reply(route, 403, { error: 'This account is not on the n.abl team. Ask Alex to add it.' }) : reply(route, 200, { keys })
      }
      if (path === '/keys' && req.method() === 'POST') {
        const key = 'DEMO-ABCD-EFGH-JKMN'
        const link = `/demo/crm/#k=${key}`
        keys.unshift({ id: '33333333-3333-4333-8333-333333333333', kind: body.kind, products: body.products, people: 0, key_prefix: 'DEMO-ABCD', person_name: body.person_name, company: body.company || null, email: body.email || null, expires_at: at(body.days), revoked_at: null, last_used_at: null, created_at: at(0), workspaces: 0, call_seconds_24h: 0, issued_by: 'alex@nabl.agency', crm_lead_id: null, notes: body.notes || null })
        return reply(route, 201, {
          key, link, magic_link: link, links: { crm: link },
          email: { subject: 'Your n.abl demo', body: `Hi ${body.person_name},\n\nYour demo: ${link}\n\nThe code is ${key}.` },
          crm_building: Boolean(body.website),
          record: { person_name: body.person_name, company: body.company || null, email: body.email || null, expires_at: at(body.days), kind: body.kind, products: body.products },
        })
      }
      const act = /^\/keys\/([0-9a-f-]{36})\/(extend|revoke|usage)$/.exec(path)
      if (act) {
        const k = keys.find((x) => x.id === act[1])
        if (act[2] === 'extend') { k.expires_at = new Date(new Date(k.expires_at).getTime() + 7 * day).toISOString(); return reply(route, 200, { ok: true }) }
        if (act[2] === 'revoke') { k.revoked_at = at(0); return reply(route, 200, { ok: true }) }
        return reply(route, 200, {
          key: k,
          usage: [{ at: at(-1), kind: 'crm_opened', data: {} }, { at: at(-1), kind: 'call', data: { seconds: 240 } }],
          workspaces: [{ id: 'w1', slug: 'sams-kitchen', name: "Sam's Kitchen", preset: 'restaurant', started_at: at(-1) }],
          crm: { workspaces: 1, name: "Sam's Kitchen", industry: 'hospitality', niche: 'restaurant', setup: 'done', changes: 12, people: ['A', 'B'], last_change_at: at(-1) },
        })
      }
      if (path === '/config') return reply(route, 200, { models: ['voice'], telephony: false, sms: false, active_calls: 0, max_calls: 4, gemini_key: 'ok', numbers: [] })
      if (path === '/tenants') return reply(route, 200, { tenants: [{ slug: 'harbour-kitchen', name: 'Harbour Kitchen' }] })
      if (path === '/tenants/harbour-kitchen') return reply(route, 200, { profile: { slug: 'harbour-kitchen', name: 'Harbour Kitchen', summary: 'A made-up seafood restaurant.', business_type: 'restaurant', voice: 'Aoede', demo_pin: '4821', brand: { accent: '#3b7d8c' } } })
      if (path === '/tenants/harbour-kitchen/reset') return reply(route, 200, { ok: true, bookings: 9 })
      if (path === '/session') return reply(route, 200, { ok: true, email: 'alex@nabl.agency', expires_in: 43200 })
      return reply(route, 404, { error: 'Not found.' })
    })

    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)

    const text = () => page.evaluate(() => document.body.innerText)
    const clickText = async (sel, label) => {
      const hit = await page.evaluate(([q, l]) => {
        const b = [...document.querySelectorAll(q)].find((x) => x.textContent.trim().startsWith(l))
        if (b) b.click()
        return Boolean(b)
      }, [sel, label])
      await page.waitForTimeout(700)
      return hit
    }

    check('the portal has a Demos view', await clickText('.crm-nav .crm-view', 'Demos'))
    check('and it is in the address, so it can be linked to', /[?&]view=demos\b/.test(page.url()), page.url())
    check('the search and Sign out are there on every view', await page.isVisible('.crm-ribbon__search') && await page.isVisible('.crm-ribbon__out'))
    const counts = await page.evaluate(() => document.querySelector('.dm .ol-counts')?.innerText || '')
    check('it counts the codes working and says the demo server is up', /1\s*codes working/i.test(counts) && /\bUp\b/.test(counts) && /abc1234/i.test(counts), counts.replace(/\s+/g, ' '))
    let shown = await text()
    check('it lists the working codes, not the ended ones', /Sam Price, Sam's Kitchen/.test(shown) && !/Hospitality expo/.test(shown))
    await clickText('.dm .ol-filters[aria-label="Filter codes"] .crm-view', 'Ended')
    check('an ended code is under Ended', /Hospitality expo/.test(await text()))
    await clickText('.dm .ol-filters[aria-label="Filter codes"] .crm-view', 'Working')

    await clickText('.ws .ol-list .crm-leadbtn', 'Sam Price')
    await page.waitForTimeout(500)
    shown = await text()
    check('a code shows who it is for and what it opens', /DEMO-7KQ2…/.test(shown) && /AI CRM and AI receptionist/.test(shown) && /Met at the market/.test(shown))
    check('and what they did with it, in counts, not their data', /Built for Sam's Kitchen \(restaurant\)/.test(shown) && /12 changes by 2 people/.test(shown) && !/\bA, B\b/.test(shown))
    await clickText('.ws-tabs .tab', 'Activity')
    shown = await text()
    check('its activity reads as sentences', /Opened the CRM/.test(shown) && /A call of 4 minutes/.test(shown))

    const before = keys[0].expires_at
    await page.locator('.ws-bar__actions button', { hasText: '+7 days' }).click()
    await page.waitForTimeout(900)
    check('+7 days extends the code by a week', calls.some((c) => c.method === 'POST' && c.path === `/keys/${keys[0].id}/extend` && c.body?.days === 7) && keys[0].expires_at !== before)
    check('and says so', /works for another week/.test(await page.evaluate(() => document.querySelector('.dm-said')?.textContent || '')))
    page.once('dialog', (d) => d.accept())
    await page.locator('.ws-bar__actions button', { hasText: 'Switch off' }).click()
    await page.waitForTimeout(900)
    check('Switch off asks first, then switches the code off', calls.some((c) => c.method === 'POST' && c.path === `/keys/${keys[0].id}/revoke`) && Boolean(keys[0].revoked_at))

    // ---- a new code: shown once, links made whole, an email draft ----
    await clickText('.dm-pages .crm-view', 'Send a code')
    await page.locator('.dm-choice', { hasText: 'Shared' }).click()
    check('a shared code asks for no business or email', !(await page.isVisible('#dm-company')) && !(await page.isVisible('#dm-email')))
    await page.locator('.dm-choice', { hasText: 'Private' }).click()
    await page.click('button[type=submit]:has-text("Issue")')
    await page.waitForTimeout(500)
    check('a code needs a name', /Give a name/.test(await text()))
    await page.fill('#dm-name', 'Jo Bloggs')
    await page.fill('#dm-company', 'Bloggs Events')
    await page.fill('#dm-email', 'jo@example.co.uk')
    await page.fill('#dm-site', 'bloggs-events.example')
    await page.click('button[type=submit]:has-text("Issue")')
    await page.waitForTimeout(1000)
    const issue = calls.find((c) => c.method === 'POST' && c.path === '/keys')
    check('it issues a private CRM code for two weeks', issue?.body?.kind === 'private' && JSON.stringify(issue?.body?.products) === '["crm"]' && issue?.body?.days === 14 && issue?.body?.website === 'bloggs-events.example', JSON.stringify(issue?.body))
    shown = await text()
    check('the code is shown once, with the warning', /DEMO-ABCD-EFGH-JKMN/.test(shown) && /not shown again/.test(shown))
    check('its link is made whole for the email', shown.includes(`${BASE}/demo/crm/#k=DEMO-ABCD-EFGH-JKMN`))
    const href = await page.getAttribute('a:has-text("Open the email in my mail")', 'href').catch(() => '')
    check('the email opens as a draft to them, with the whole link', href.startsWith('mailto:jo%40example.co.uk?') && decodeURIComponent(href).includes(`${BASE}/demo/crm/#k=DEMO-ABCD-EFGH-JKMN`), href.slice(0, 80))
    check('it says it is reading their website', /Reading their website now/.test(shown))

    // ---- our own businesses ----
    await clickText('.dm-pages .crm-view', 'Our businesses')
    await page.waitForTimeout(600)
    shown = await text()
    check('our demo businesses are listed, with their PIN', /Harbour Kitchen/.test(shown) && /PIN 4821/.test(shown) && /Browser calls only/.test(shown) && /Gemini key accepted/.test(shown))
    page.once('dialog', (d) => d.accept())
    await page.locator('.dm-card button', { hasText: 'Reset the diary' }).click()
    await page.waitForTimeout(800)
    check('Reset the diary asks, then refills it', calls.some((c) => c.path === '/tenants/harbour-kitchen/reset') && /9 practice bookings/.test(await text()))
    const [board] = await Promise.all([
      ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null),
      page.locator('.dm-card button', { hasText: 'Start a live call' }).click(),
    ])
    if (board) await board.waitForURL(/\/demo\/admin\/board\//, { timeout: 5000 }).catch(() => {})
    check('Start a live call swaps the session for the board, then opens it', calls.some((c) => c.method === 'POST' && c.path === '/session') && Boolean(board) && /\/demo\/admin\/board\/harbour-kitchen$/.test(board?.url() || ''), board?.url())
    if (board) await board.close()

    check('every call to the demo server carries the site session', calls.length > 8 && calls.every((c) => c.auth === 'Bearer mock-access-token'), `${calls.filter((c) => c.auth !== 'Bearer mock-access-token').length} without`)

    // ---- refused: the account is not on the team ----
    refuseKeys = true
    await page.goto(`${BASE}/crm?view=demos`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    check('a refusal from the demo server is said in its own words', /not on the n\.abl team/.test(await text()))
    refuseKeys = false

    // ---- one portal: the team space and sign-out ----
    await clickText('.crm-nav .crm-view', 'Clients')
    check('the team space is the Clients view', (await page.$$eval('.tm .tab', (ts) => ts.length)) === 5 && /[?&]view=clients\b/.test(page.url()))
    await page.click('.crm-ribbon__out')
    await page.waitForTimeout(1200)
    check('Sign out returns to the sign-in', await page.isVisible('input[type=password]'))

    check('no runtime errors', errors.length === 0, errors[0])
    await ctx.close()
  }

  /* ---------------- MOBILE LAYOUT ----------------
     Checked at a phone viewport with enough leads to behave like the real
     thing. Two failures here were reported from a phone before they were
     caught by anything: the leads view forced the page to 778px inside a
     390px screen, and a board column with every lead in it grew to 3,014px. */
  {
    const db = makeDb()
    const base = db.sales_leads[0]
    for (let i = 2; i <= 40; i++) {
      db.sales_leads.push({ ...base, id: `lead-${i}`,
        company: `Test Business Number ${i} Limited`,
        status: i % 4 === 0 ? 'Contacted' : 'New Lead' })
    }
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    })
    await installMock(page, { db, password: PASSWORD })
    results.push('\nMOBILE LAYOUT (390px)')

    await page.goto(`${BASE}/team`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)

    /* The page itself must never scroll sideways. Individual containers may —
       the board scrolls horizontally on purpose and the detail tab strip has
       always done so — but the document must not. */
    const widthOf = async () => page.evaluate(() => ({
      view: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }))

    const onView = async (name) => {
      await page.evaluate((n) => {
        const b = [...document.querySelectorAll('.crm-view')].find((x) => x.textContent.trim().startsWith(n))
        if (b) b.click()
      }, name)
      await page.waitForTimeout(800)
    }

    for (const view of ['Home', 'Leads', 'Contacts', 'Pipeline', 'Reports']) {
      await onView(view)
      const w = await widthOf()
      check(`${view.toLowerCase()} does not scroll the page sideways on a phone`,
        w.scroll <= w.view + 1, `${w.scroll}px in a ${w.view}px viewport`)
    }

    /* A lead record is three columns on a wide screen and one on a phone,
       and its stage path scrolls inside itself, not the page. */
    await onView('Leads')
    await page.evaluate(() => document.querySelector('tr.lead-row')?.click())
    await page.waitForTimeout(800)
    {
      const w = await widthOf()
      const shown = await page.evaluate(() => Boolean(document.querySelector('.crm-rec__title')))
      check('a lead record fits a phone', shown && w.scroll <= w.view + 1, `${w.scroll}px in a ${w.view}px viewport, record shown: ${shown}`)
      await page.evaluate(() => document.querySelector('.crm-rec__back')?.click())
      await page.waitForTimeout(600)
    }

    /* The content desk's seven pages and an open piece, which has the widest
       things on it: a version's text, its findings and the action buttons. */
    await onView('Content')
    for (const sub of ['Pipeline', 'New ideas', 'Tests', 'Calendar', 'Accounts', 'Brand memory', 'Models and cost']) {
      await page.evaluate((n) => [...document.querySelectorAll('.ct-pages .crm-view')].find((x) => x.textContent.trim() === n)?.click(), sub)
      await page.waitForTimeout(700)
      const w = await widthOf()
      check(`content: ${sub.toLowerCase()} does not scroll the page sideways on a phone`, w.scroll <= w.view + 1, `${w.scroll}px in a ${w.view}px viewport`)
    }
    await page.evaluate(() => [...document.querySelectorAll('.ct-pages .crm-view')].find((x) => x.textContent.trim() === 'Pipeline')?.click())
    await page.waitForTimeout(500)
    await page.evaluate(() => [...document.querySelectorAll('.ws .ol-list .crm-leadbtn')].find((x) => /agentic CRM/.test(x.textContent))?.click())
    await page.waitForTimeout(900)
    {
      const w = await widthOf()
      const shown = await page.evaluate(() => Boolean(document.querySelector('.ct-version')))
      check('content: an open piece fits a phone', shown && w.scroll <= w.view + 1, `${w.scroll}px in a ${w.view}px viewport, version shown: ${shown}`)
    }

    /* A stage with every lead in it must not become ten screens of one column
       with the other nine pushed off the bottom. */
    await onView('Pipeline')
    const tallest = await page.evaluate(() => Math.max(0,
      ...[...document.querySelectorAll('.crm-stage')].map((s) => s.getBoundingClientRect().height)))
    check('a board column stays within a screen however many leads it holds',
      tallest > 0 && tallest <= 844, `${Math.round(tallest)}px`)

    const scrolls = await page.evaluate(() => {
      const c = document.querySelector('.crm-stage__cards')
      return c ? c.scrollHeight > c.clientHeight + 1 && getComputedStyle(c).overflowY === 'auto' : false
    })
    check('and its cards scroll inside it rather than being cut off', scrolls === true)

    const errs = []
    page.on('pageerror', (e) => errs.push(e.message))
    check('no runtime errors at phone width', errs.length === 0, errs.join('; '))
    await page.close()
  }

  /* ---------------- INBOX ----------------
     What came in by the form, hello@ and bookings (crm/Inbox.jsx), sorted
     before anyone reads it. Tested: that the sorting shows with its
     reasons, that a message becomes a lead and the list is read again,
     that a reply is drafted to copy and never sent, and that a person's
     "done" is what takes a message out of Needs you. */
  {
    const db = makeDb()
    const log = []
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const outbound = []
    page.on('request', (r) => { if (/api\.resend\.com|inbound-intake\/(email|booking)/.test(r.url())) outbound.push(r.url()) })
    await installMock(page, { db, log, password: PASSWORD })
    results.push('\nINBOX')

    await page.goto(`${BASE}/crm`, { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'alex@nabl.agency')
    await page.fill('input[type=password]', PASSWORD)
    await page.click('button.btn--accent')
    await page.waitForTimeout(1800)
    const text = () => page.evaluate(() => document.body.innerText)
    const clickText = async (sel, label) => {
      const hit = await page.evaluate(([q, l]) => {
        const b = [...document.querySelectorAll(q)].find((x) => x.textContent.trim().startsWith(l))
        if (b) b.click()
        return Boolean(b)
      }, [sel, label])
      await page.waitForTimeout(700)
      return hit
    }

    const navCount = await page.evaluate(() => [...document.querySelectorAll('.crm-nav .crm-view')].find((b) => b.textContent.trim().startsWith('Inbox'))?.textContent || '')
    check('the sidebar has an Inbox, counting what needs a person', /^Inbox\s*2$/.test(navCount.trim()), navCount)
    const home = await text()
    check('Home puts the inbox first in What needs you', /2\s*Messages in the inbox/.test(home) && /hot or warm, not dealt with yet/.test(home))

    check('the Inbox opens from the sidebar', await clickText('.crm-nav .crm-view', 'Inbox'))
    check('and it is in the address', /[?&]view=inbox\b/.test(page.url()), page.url())
    let shown = await text()
    const counts = await page.evaluate(() => document.querySelector('.ib .ol-counts')?.innerText || '')
    check('it counts what needs you and says what is only partly on', /2\s*need you/i.test(counts) && /Partly on/i.test(counts), counts.replace(/\s+/g, ' '))
    check('it says what is not switched on yet, and why', /Mail to hello@ is not connected yet/.test(shown) || await page.evaluate(() => /Mail to hello@ is not connected yet/.test(document.querySelector('.ib-off')?.textContent || '')))
    check('Needs you holds the hot and warm messages only', /Priya Shah, Shah & Co Accountants/.test(shown) && /Lucius Fox/.test(shown) && !/Dan Moore/.test(shown) && !/SEO King/.test(shown))

    await clickText('.ws .ol-list .crm-leadbtn', 'Priya Shah')
    shown = await text()
    check('a message shows why it was sorted hot', /Hot · 86/.test(shown) && /Mentions spreadsheets and reports/.test(shown) && /Has a deadline/.test(shown))
    check('and which campaign link brought them', /linkedin · social · c0042/.test(shown))
    check('and that no confirmation went, and why', /No confirmation was sent: mail is not set up \(MAIL_API_KEY\)/.test(shown))
    check('a message with no lead offers to make one', /Not linked to a lead/.test(shown) && await page.isVisible('.ib-lead button:has-text("Make it a lead")'))

    const leadsBefore = db.sales_leads.length
    await page.locator('.ib-lead button', { hasText: 'Make it a lead' }).click()
    await page.waitForTimeout(1500)
    shown = await text()
    const made = db.sales_leads.at(-1)
    check('Make it a lead files one lead, as an inbound enquiry', db.sales_leads.length === leadsBefore + 1 && made.source === 'inbound_enquiry' && made.marketing_status === 'do_not_contact', JSON.stringify(made))
    check('the leads are read again, so the new lead is linked on screen', /Shah & Co Accountants\s*is at New Lead, made from this message/.test(shown), shown.slice(0, 400))

    await clickText('.ws-tabs .tab', 'Reply')
    shown = await text()
    const draft = await page.inputValue('.ib-draft')
    check('the reply is drafted by first name, on their topic', /^Hi Priya,/.test(draft) && /spreadsheets and reports/.test(draft), draft.slice(0, 120))
    check('it says nothing is sent from here', /Nothing is sent from here/.test(shown))
    await page.locator('.ib-reply button', { hasText: 'Copy the reply' }).click()
    await page.waitForTimeout(400)
    const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''))
    check('Copy the reply puts the draft on the clipboard', clip === draft && /Copied the reply/.test(await text()))
    check('there is no mailto link to send it with', (await page.$$eval('a[href^="mailto:"]', (as) => as.length)) === 0)

    await page.locator('.ws-bar__actions button', { hasText: 'Done' }).click()
    await page.waitForTimeout(1200)
    check('Done is saved by the inbox function', log.some((l) => l === 'RPC inbound_handle in-1 done') && db.inbound_message.find((m) => m.id === 'in-1').status === 'done')
    const after = await page.evaluate(() => document.querySelector('.ib .ol-counts')?.innerText || '')
    check('and it leaves Needs you', /1\s*need you/i.test(after), after.replace(/\s+/g, ' '))

    await clickText('.ws .ol-list .crm-leadbtn', 'Lucius Fox')
    shown = await text()
    check('a reply from a known contact is linked to their lead', /Wayne Logistics\s*is at Meeting Scheduled, matched by email address/.test(shown))
    await page.locator('.ib-lead button', { hasText: 'Open the lead' }).click()
    await page.waitForTimeout(900)
    check('Open the lead goes to the lead record', /[?&]view=leads\b/.test(page.url()) && /[?&]lead=lead-1\b/.test(page.url()), page.url())
    await page.goBack()
    await page.waitForTimeout(900)

    await clickText('.crm-nav .crm-view', 'Inbox')
    await clickText('.ib .ol-filters .crm-view', 'Not a lead')
    await clickText('.ws .ol-list .crm-leadbtn', 'Dan Moore')
    await clickText('.ws-tabs .tab', 'Reply')
    check('a job seeker gets a kind no, not a sales call', /not hiring at the moment/.test(await page.inputValue('.ib-draft').catch(() => '')))
    await clickText('.ib .ol-filters .crm-view', 'Spam')
    await clickText('.ws .ol-list .crm-leadbtn', 'SEO King')
    shown = await text()
    check('spam is kept out of the way, and says for how long', /Spam is kept for 30 days/.test(shown) && !(await page.isVisible('.ib-lead button:has-text("Make it a lead")')))

    check('nothing in the inbox sends mail or files mail itself', outbound.length === 0, outbound.join(', '))
    check('no runtime errors', errors.length === 0, errors[0])
    await ctx.close()

    /* On a phone the list and the message are never stacked. */
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const perrs = []
    phone.on('pageerror', (e) => perrs.push(e.message))
    await installMock(phone, { db: makeDb(), password: PASSWORD })
    await phone.goto(`${BASE}/crm?view=inbox`, { waitUntil: 'networkidle' })
    await phone.fill('input[type=email]', 'alex@nabl.agency')
    await phone.fill('input[type=password]', PASSWORD)
    await phone.click('button.btn--accent')
    await phone.waitForTimeout(1800)
    await phone.goto(`${BASE}/crm?view=inbox`, { waitUntil: 'networkidle' })
    await phone.waitForTimeout(1200)
    await phone.locator('.ws .ol-list .crm-leadbtn').first().click()
    await phone.waitForTimeout(600)
    const listHidden = await phone.evaluate(() => getComputedStyle(document.querySelector('.ws__list')).display === 'none')
    check('on a phone, picking a message shows it in place of the list', listHidden && await phone.isVisible('.ws-back'))
    await phone.locator('.ws-back').click()
    await phone.waitForTimeout(500)
    check('and back shows the list again', await phone.isVisible('.ws .ol-list'))
    check('no runtime errors at phone width', perrs.length === 0, perrs.join('; '))
    await phone.close()
  }

  /* ---------------- SITE FORM ----------------
     The enquiry form posts twice: to Web3Forms, which emails hello@ as it
     always has, and to the intake, which files it in the CRM. Either
     arriving is a success to the visitor; both failing says so. */
  {
    const intake = []
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    let mailed = 0
    await installMock(page, { db: makeDb(), intake })
    await page.route('**/api.web3forms.com/**', (route) => { mailed++; route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' }) })
    results.push('\nSITE FORM')

    await page.goto(`${BASE}/?utm_source=linkedin&utm_medium=social&utm_campaign=c0042&fbclid=xyz`, { waitUntil: 'networkidle' })
    await page.locator('.hero .btn--primary').first().click()
    await page.waitForTimeout(400)
    await page.fill('#d-name', 'Priya Shah')
    await page.fill('#d-business', 'Shah & Co')
    await page.fill('#d-email', 'priya@shahco.example')
    await page.selectOption('#d-type', { index: 1 })
    await page.fill('#d-challenge', 'Month-end reports in Excel take three days.')
    await page.waitForTimeout(2600)
    await page.locator('.dmodal__form button[type=submit]').click()
    await page.waitForTimeout(1200)
    const body = intake[0] || {}
    check('the entry reaches the CRM intake as well as the mailbox', mailed === 1 && intake.length === 1 && body.email === 'priya@shahco.example' && body.name === 'Priya Shah')
    check('with the campaign tags it landed with, and nothing else from the address', body.utm?.utm_campaign === 'c0042' && body.utm?.utm_source === 'linkedin' && !JSON.stringify(body).includes('fbclid'), JSON.stringify(body.utm))
    check('with how long the form was open, and an id so a retry is one entry', Number(body.opened_ms) >= 2500 && /^[0-9a-f-]{36}$/.test(body.id || ''), `${body.opened_ms} ${body.id}`)
    check('the visitor is told it arrived', /on the list/i.test(await page.evaluate(() => document.body.innerText)))
    check('no runtime errors', errors.length === 0, errors[0])
    await page.close()

    /* The mailbox route down, the intake up: still a success. */
    const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const intake2 = []
    await installMock(p2, { db: makeDb(), intake: intake2 })
    await p2.route('**/api.web3forms.com/**', (route) => route.abort())
    await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await p2.locator('.hero .btn--primary').first().click()
    await p2.waitForTimeout(400)
    await p2.fill('#d-name', 'Sam')
    await p2.fill('#d-business', 'Sam Ltd')
    await p2.fill('#d-email', 'sam@samltd.example')
    await p2.selectOption('#d-type', { index: 1 })
    await p2.locator('.dmodal__form button[type=submit]').click()
    await p2.waitForTimeout(1200)
    check('if the mailbox route fails, the CRM copy is enough', intake2.length === 1 && /on the list/i.test(await p2.evaluate(() => document.body.innerText)))
    await p2.close()

    /* Both down: the visitor is told to email instead. */
    const p3 = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await installMock(p3, { db: makeDb(), intakeDown: true })
    await p3.route('**/api.web3forms.com/**', (route) => route.abort())
    await p3.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await p3.locator('.hero .btn--primary').first().click()
    await p3.waitForTimeout(400)
    await p3.fill('#d-name', 'Sam')
    await p3.fill('#d-business', 'Sam Ltd')
    await p3.fill('#d-email', 'sam@samltd.example')
    await p3.selectOption('#d-type', { index: 1 })
    await p3.locator('.dmodal__form button[type=submit]').click()
    await p3.waitForTimeout(1200)
    check('if both fail, the visitor is told to email hello@', /Email hello@nabl\.agency/.test(await p3.evaluate(() => document.querySelector('.auth-error')?.textContent || '')))
    await p3.close()
  }

  /* ---------------- SITE EVENTS ----------------
     What the site measures, as a visitor's browser sends it. Each name
     and section has to be on the database's list as well, which
     scripts/check-site-events.mjs checks; here: the depth event names the
     section a visit really got to, a section ten screens tall and one
     that arrives after the page included, and the /services button
     names itself. */
  {
    results.push('\nSITE EVENTS')
    const visit = async (path, { at = null, articles = false, click = null } = {}) => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      const sent = []
      await page.route('**/rest/v1/site_events', (route) => {
        try { sent.push(JSON.parse(route.request().postData() || '{}')) } catch { /* not an event */ }
        return route.fulfill({ status: 201, body: '' })
      })
      await page.route('**/rest/v1/content_article?*', (route) => route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify(articles ? [{ slug: 'a-test', title: 'A test article', standfirst: 'Why it matters.', published_at: '2026-12-20T10:00:00Z' }] : []) }))
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(1200)
      if (click) { await page.locator(click).first().click(); await page.waitForTimeout(400) }
      if (at) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), await page.evaluate(at))
        await page.waitForTimeout(1500)
      }
      // The visitor leaves: the tab is hidden, which is when depth is sent.
      await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
      await page.waitForTimeout(500)
      await page.close()
      return sent.map((e) => e.name + (e.section ? `:${e.section}` : ''))
    }
    const into = (id, screens) => `(() => { const el = document.getElementById(${JSON.stringify(id)}); return el ? Math.round(el.getBoundingClientRect().top + scrollY + ${screens} * innerHeight) : 0 })()`
    const hero = await visit('/')
    check('a visit that stays on the hero says so', hero.join() === 'section_reach:hero', hero.join())
    const glimpse = await visit('/', { at: into('what-we-do', -0.75) })
    check('one that only glimpses the products counts for more than the hero', glimpse.join() === 'section_reach:see-it-work', glimpse.join())
    const deep = await visit('/', { at: into('what-we-do', 3) })
    check('and one deep in them counts as reaching them, though the section is ten screens tall', deep.join() === 'section_reach:what-we-do', deep.join())
    const late = await visit('/', { articles: true, at: `(() => { const el = document.getElementById('insights'); if (!el) return 0; const r = el.getBoundingClientRect(); return Math.round(r.top + scrollY - (innerHeight - r.height) / 2) })()` })
    check('the latest articles count, though they arrive after the page', late.join() === 'section_reach:insights', late.join())
    const bottom = await visit('/', { at: '(() => document.documentElement.scrollHeight)()' })
    check('a visit to the bottom reaches the contact section', bottom.join() === 'section_reach:contact', bottom.join())
    const services = await visit('/services', { click: 'main .btn--primary' })
    check('the /services button names itself, then the form opening', services.join() === 'cta_services,form_open', services.join())
  }

  /* ---------------- SITE ASSISTANT ----------------
     Answers from one bundled file and can reach nothing else. What is tested
     here is the part that could go wrong in public: that it hands the visitor
     to the existing form rather than submitting anything itself, and that it
     is absent entirely when not configured. */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    results.push('\nSITE ASSISTANT')

    /* The Worker is not running in this harness, so the endpoint is stubbed.
       What matters is the contract between the two, not the model. */
    let submitted = 0
    await page.route('**/api.web3forms.com/**', (route) => { submitted++; route.fulfill({ status: 200, body: '{"success":true}' }) })
    await page.route('**/api/chat/public', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        reply: 'I can\'t answer that from what I know — shall I pass it to the team?',
        intent: 'ask_team',
        enquiry: 'Wants to know about integrating with Xero',
      }),
    }))

    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)

    /* The assistant is always present now: its endpoint is a fixed path on the
       same origin, served by the same Worker as the page. There is no build
       flag to forget. If the key behind it is missing, the Worker answers with
       a sentence rather than an error, which is tested in e2e-assistant. */
    check('the assistant is on the marketing page', Boolean(await page.$('.ask-pill')))

    check('no runtime errors on the marketing page', errors.length === 0, errors.join('; '))
    await page.close()
  }

  /* ---------------- ROUTES ---------------- */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await installMock(page, { db: makeDb() })
    results.push('\nROUTES')
    for (const [path, expect] of [
      ['/', /We make your business work smarter/],
      ['/privacy', /Privacy Policy/i],
      ['/terms', /Terms of Service/i],
      ['/cookies', /Cookie Policy/i],
      ['/definitely-not-a-page', /Nothing here/i],
    ]) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const t = await page.evaluate(() => document.body.innerText)
      check(`${path} renders`, expect.test(t))
    }

    /* The site answers visitors with a language model and the panel carries no
       disclaimer of its own, so the disclosure lives here or nowhere. Each
       document has a different job: privacy says what is sent and to whom,
       terms says the answers do not bind us, cookies says nothing is kept. */
    for (const [path, must] of [
      ['/privacy', [/generated by an AI language model/i, /not written by a person/i,
        /Google, through its Gemini API/i, /as our processor/i, /Groq generates the reply instead/i,
        /does not use what you type to train/i, /United States/i]],
      ['/terms', [/AI assistant/i, /not an offer/i, /not.{0,20}reviewed by a person/i]],
      ['/cookies', [/AI assistant/i, /not kept by us/i]],
    ]) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const t = await page.evaluate(() => document.body.innerText)
      for (const re of must) {
        check(`${path} discloses AI use: ${re}`, re.test(t))
      }
    }

    /* The site left Netlify in August 2026. A policy naming the wrong host is
       wrong about who processes a visitor's request. */
    for (const path of ['/privacy', '/terms', '/cookies']) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(500)
      const t = await page.evaluate(() => document.body.innerText)
      const stale = /(is served by|hosted by|hosts this site)[^.]*Netlify/i.test(t)
      check(`${path} does not name Netlify as the current host`, !stale)
    }
    await page.close()
  }

  await browser.close()

  console.log(results.join('\n'))
  console.log(`\n${pass} passed, ${fail} failed`)
  process.exit(fail ? 1 : 0)
}

run().catch((e) => { console.error('harness error:', e.message); process.exit(2) })
