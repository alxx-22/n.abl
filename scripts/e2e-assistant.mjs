/* The site assistant, tested against a build that actually has it enabled.

   Separate from the main e2e run because it stubs the Worker endpoint and
   drives a full exchange. What it tests is the claim the whole design rests
   on:

     the assistant hands the visitor to the existing enquiry form,
     it does not submit anything itself.

   The Worker is stubbed. What is under test is the contract between the page
   and the endpoint, not the model behind it.

   Usage: node scripts/e2e-assistant.mjs
*/

import { execFileSync, spawn } from 'node:child_process'
import { chromium } from 'playwright'

const PORT = 4199
const BASE = `http://localhost:${PORT}`
let pass = 0, fail = 0
const ok = (n) => { pass++; console.log(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; console.log(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const check = (n, cond, d) => (cond ? ok(n) : bad(n, d))

console.log('\n  building…')
execFileSync('npm', ['run', 'build'], { stdio: 'pipe' })

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT)], { stdio: 'ignore' })
const browser = await chromium.launch()

try {
  for (let i = 0; i < 40; i++) {
    try { await fetch(BASE); break } catch { await new Promise((r) => setTimeout(r, 250)) }
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  /* Anything reaching Web3Forms is a submission. The assistant must cause
     none — the visitor pressing Send in the real form is the only path. */
  let submissions = 0
  await page.route('**api.web3forms.com**', (route) => {
    submissions++
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' })
  })

  let sentToEndpoint = null
  await page.route('**/api/chat/public', (route) => {
    sentToEndpoint = JSON.parse(route.request().postData() || '{}')
    route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        reply: "I can't answer that from what I know — shall I pass it to the team?",
        intent: 'ask_team',
        enquiry: 'Wants to know about integrating with Xero',
      }),
    })
  })

  console.log('\nSITE ASSISTANT')
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)

  check('the launcher is present', Boolean(await page.$('.ask-pill')))

  /* The launcher becomes the window: it hides under it while it is open, and
     the question box has the focus so the visitor can type straight away. */
  await page.click('.ask-pill')
  await page.waitForTimeout(700)
  check('opening it shows the panel', Boolean(await page.$('#site-assistant')))
  check('and the launcher steps aside under it', Boolean(await page.$('.ask-pill.ask-pill--away')))
  check('and the question box has the focus',
    await page.evaluate(() => document.activeElement?.matches('#site-assistant textarea')))
  const opener = await page.evaluate(() => document.querySelector('.assistant__log')?.innerText || '')
  check('and it says up front that it will hand over when it cannot answer',
    /pass it to the team|can't answer|can’t answer/i.test(opener))

  /* Closing is animated: the window folds back into the launcher's outline,
     so it outlives the click. Then the launcher is back at once, with the
     focus, not after a delay. Done here, before the handoff opens a dialog
     over the page. */
  await page.click('#site-assistant .ask-head__close')
  await page.waitForTimeout(60)
  check('closing keeps the panel on screen to fold away',
    Boolean(await page.$('#site-assistant')))
  await page.waitForTimeout(550)
  check('and then it is gone', (await page.$$('#site-assistant')).length === 0)
  const back = await page.evaluate(() => {
    const p = document.querySelector('.ask-pill')
    return { opacity: Number(getComputedStyle(p).opacity), focused: document.activeElement === p }
  })
  check('and the launcher is back straight away', back.opacity > 0.95, String(back.opacity))
  check('with the focus returned to it', back.focused)

  await page.click('.ask-pill')
  await page.waitForTimeout(700)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(650)
  check('Esc closes it too', (await page.$$('#site-assistant')).length === 0)

  await page.click('.ask-pill')
  await page.waitForTimeout(700)
  check('and it opens again afterwards, not stuck half-closed',
    Boolean(await page.$('#site-assistant')) && !(await page.$('.ask-pill:not(.ask-pill--away)')))

  /* The box is a textarea so that shift+Enter can break a line and the height
     can follow the text. Measure it empty, then with enough text to wrap. */
  const emptyHeight = await page.evaluate(
    () => document.querySelector('#site-assistant textarea')?.getBoundingClientRect().height || 0)
  await page.fill('#site-assistant textarea',
    'Do you integrate with Xero, and if so how long does that sort of thing usually take to set up end to end?')
  await page.waitForTimeout(120)
  const grownHeight = await page.evaluate(
    () => document.querySelector('#site-assistant textarea')?.getBoundingClientRect().height || 0)
  check('the input grows as the text wraps', grownHeight > emptyHeight + 8,
    `${emptyHeight} -> ${grownHeight}`)

  await page.fill('#site-assistant textarea', 'Do you integrate with Xero?')
  await page.waitForTimeout(120)
  const shrunkHeight = await page.evaluate(
    () => document.querySelector('#site-assistant textarea')?.getBoundingClientRect().height || 0)
  /* And back down again. A box that can only ever get taller is the bug this
     guards: scrollHeight of an already-tall element includes its own height,
     so the reset to auto has to happen first. */
  check('and shrinks again when the text does', shrunkHeight < grownHeight - 4,
    `${grownHeight} -> ${shrunkHeight}`)

  /* The mark is a speech bubble with n.abl's amber full stop in it. There is
     no live dot and no glow. While an answer is being written the full stop
     in the window's header blinks like a text cursor, and only then. */
  check('the launcher carries the speech bubble and the amber full stop',
    Boolean(await page.$('.ask-pill .amark .amark__bubble'))
      && Boolean(await page.$('.ask-pill .amark .amark__stop')))
  check('and no live dot anywhere', (await page.$$('.mark-live, .mark-tile')).length === 0)
  const blink = await page.evaluate(() => {
    const panel = document.querySelector('#site-assistant')
    const stop = panel.querySelector('.ask-head .amark__stop')
    const idle = getComputedStyle(stop).animationName
    panel.classList.add('ask-panel--busy')
    const busy = getComputedStyle(stop).animationName
    panel.classList.remove('ask-panel--busy')
    return { idle, busy }
  })
  check('the header full stop holds still at rest', blink.idle === 'none', blink.idle)
  check('and blinks while an answer is being written', blink.busy === 'amark-cursor', blink.busy)
  check('and no disclaimer paragraph in the panel, the legal pages carry that',
    (await page.$$('#site-assistant .assistant__note')).length === 0)

  await page.click('#site-assistant button[type=submit]')
  await page.waitForTimeout(800)

  check('the question reaches the endpoint', sentToEndpoint?.message === 'Do you integrate with Xero?')
  /* The opener is ours, not the model's. Sending it back would put a message
     nobody wrote into every request. */
  check('and the canned opener is not sent back as history',
    Array.isArray(sentToEndpoint?.history) && sentToEndpoint.history.length === 0)

  const log = await page.evaluate(() => document.querySelector('.assistant__log')?.innerText || '')
  check('the reply is shown', /shall I pass it to the team/i.test(log))
  check('and a handoff is offered rather than performed', /Ask the team/i.test(log))
  check('nothing has been submitted at this point', submissions === 0)

  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.assistant__handoff button')][0]
    if (b) b.click()
  })
  await page.waitForTimeout(600)

  const dialog = await page.evaluate(() => document.body.innerText)
  check('accepting the handoff opens the enquiry form', /getting in the way/i.test(dialog))

  const prefilled = await page.evaluate(() => document.querySelector('#d-challenge')?.value || '')
  check('with what they asked already filled in', /Xero/i.test(prefilled))

  const editable = await page.evaluate(() => {
    const t = document.querySelector('#d-challenge')
    if (!t) return false
    return !t.readOnly && !t.disabled
  })
  check('and still editable, because it is a draft not a submission', editable)

  /* The assertion the whole design exists for. */
  check('the assistant submitted nothing itself', submissions === 0)

  check('no runtime errors', errors.length === 0, errors.join('; '))
} finally {
  await browser.close()
  server.kill()
}

console.log(`\n  ${pass} passed, ${fail} failed\n`)
process.exit(fail ? 1 : 0)
