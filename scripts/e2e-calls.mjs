/* ============================================================
   Sales calls, end to end: preparing one in the CRM, the calculator, the
   deck. Runs against the built app with the mocked Supabase.

   Usage: npm run build && npm run preview &
          node scripts/e2e-calls.mjs [baseURL]
   ============================================================ */
import { chromium } from 'playwright'
import { installMock, makeDb } from './mock-supabase.mjs'

const BASE = process.argv[2] || 'http://localhost:4173'
const KEY = 'nabl.sales-calls.v1'
let pass = 0, fail = 0
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail !== '' ? ` — ${detail}` : ''}`) }
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
const errors = []
const open = async () => {
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  await installMock(p, { db: makeDb(), password: 'pw' })
  return p
}
const text = (p, sel = 'body') => p.locator(sel).innerText()
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage[k] || '[]'), KEY)

try {
  console.log('\nBEHIND THE SIGN-IN')
  const crm = await open()
  await crm.goto(`${BASE}/crm/deck/anything`)
  await crm.waitForSelector('input[type=password]')
  check('a deck asks for the team sign-in', true)
  await crm.fill('input[type=email]', 'alex@nabl.agency')
  await crm.fill('input[type=password]', 'pw')
  await crm.click('button.btn--accent')
  await crm.waitForSelector('text=isn’t on this device')
  check('a call prepared elsewhere says so', true)

  console.log('\nGETTING ONE READY')
  await crm.goto(`${BASE}/crm?view=leads`)
  await crm.click('text=Prepare a call')
  await crm.waitForSelector('#cl-co')
  check('starts from a lead, with their name', (await crm.inputValue('#cl-co')) === 'Wayne Logistics')
  check('and does not start it twice', (await saved(crm)).length === 1 && !crm.url().includes('lead='), crm.url())
  check('with services picked to suit the industry', (await saved(crm))[0].services.join() === 'documents,office,knowledge')
  check('marketing is never picked for you', !(await saved(crm))[0].services.some((s) => s.startsWith('x-')))
  await crm.click('.cl-presets >> text=Phones and bookings')
  await crm.click('.cl-picks label:has-text("Chat and messaging")')
  await crm.click('text=+ Add your own')
  await crm.fill('.cl-custom input >> nth=0', 'Tender writer')
  await crm.fill('.cl-custom input >> nth=1', 'Drafts each tender from past wins.')
  await crm.fill('.cl-custom textarea', 'Reads the brief\nFinds the closest past win')
  await crm.click('[aria-label="Move Tender writer up"]')
  const call = (await saved(crm))[0]
  check('presets, single picks, your own and the order all stick', call.services.map((s) => (s.startsWith('c-') ? 'own' : s)).join() === 'voice,own,crm', call.services.join())
  await crm.fill('#cl-who', 'Lucy')
  await crm.fill('#cl-heard', 'Quotes go out two days late')
  await crm.fill('#cl-build', '4500')
  await crm.fill('#cl-month', '450')

  console.log('\nTHE CALCULATOR')
  const calc = await open()
  await calc.goto(`${BASE}/crm/calculator/${call.id}`)
  await calc.waitForSelector('.rc-form')
  check('opens empty, with none of our figures in it', /adds up here/.test(await text(calc, '.rc-out')))
  await calc.click('text=Show an example')
  check('the example says it is one', /Example figures/.test(await text(calc, '.rc-form')))

  const deck = await open()
  await deck.goto(`${BASE}/crm/deck/${call.id}`)
  await deck.waitForSelector('.dk-cover')
  check('example figures never reach the deck', (await deck.locator('#worth').count()) === 0)

  await calc.click('text=Clear the example')
  const box = (label, n = 0) => calc.locator(`label:has-text("${label}") input`).nth(n)
  await box('A month, now').fill('1000')
  check('nothing counts until what is left is answered', /adds up here/.test(await text(calc, '.rc-out')))
  await box('What’s left after', 1).fill('200')
  await box('To build, once').fill('3000')
  await box('n.abl, a month').fill('200')
  const out = await text(calc, '.rc-out')
  check('£800 a month saved, less £200: £7,200 a year', /£7,200/.test(out), out.slice(0, 120))
  check('and says when it is paid back: one to build, five at £600', /Paid back in month 6\./.test(out), out.match(/Paid back[^.]*/)?.[0])
  await calc.click('.rc-seg >> text=Half')
  check('counting half changes the answer, not the cost', /£2,400/.test(await text(calc, '.rc-out')))
  await calc.click('.rc-seg >> text=All of it')
  await calc.click('.rc-sw:has-text("Marketing")')
  check('marketing is off until switched on', await calc.locator('text=New lead generation').isVisible())

  console.log('\nTHE DECK')
  await deck.waitForSelector('#worth')
  check('an open deck follows the changes', true)
  let said = await text(deck)
  check('it is theirs', /AI\s*built around Wayne Logistics/.test(said) && /Lucy, here’s/.test(said) && /Quotes go out two days late/.test(said))
  check('shows the picked services in order', (await deck.locator('.dk-plan b').allInnerTexts()).join() === 'Voice receptionist,Tender writer,Agentic CRM')
  check('and your own, with its detail', /Finds the closest past win/.test(said))
  check('the price stays out until you say', !/£4,500|£3,000|after our fees/i.test(said))
  check('marketing is not offered to somebody who didn’t ask', !/lead generation|Ads, watched/i.test(said))
  check('all five steps of onboarding', (await deck.locator('.dk-steps [data-stop]').count()) === 5)
  check('nothing of the CRM is on it', !/Argument log|Pipeline board|Sign out|Meeting Scheduled/i.test(said))
  check('nor in the name of the tab', (await deck.title()) === 'n.abl for Wayne Logistics')

  await crm.reload(); await crm.waitForSelector('#cl-build')
  await crm.click('text=Show the price in the deck')
  await crm.click('.cl-check:has-text("Who builds it")')
  await deck.waitForSelector('.dk-price')
  said = await text(deck)
  check('the price shows when you say', /£3,000/.test(said) && /£200/.test(said))
  check('and a part switched off goes', (await deck.locator('#proof').count()) === 0)

  const at = () => deck.locator('.dk-nav span').innerText()
  const from = await at()
  await deck.keyboard.press('PageDown'); await deck.waitForTimeout(250)
  await deck.keyboard.press('ArrowRight'); await deck.waitForTimeout(250)
  check('steps on with the keyboard or a clicker', from.startsWith('1 ') && (await at()).startsWith('3 '), `${from} then ${await at()}`)
  await deck.keyboard.press('PageUp'); await deck.waitForTimeout(250)
  check('and back', (await at()).startsWith('2 '))
  let steps = 0
  while (!(await deck.locator('.dk-nav [aria-label="Next"]').isDisabled()) && steps++ < 30) { await deck.keyboard.press('PageDown'); await deck.waitForTimeout(80) }
  await deck.waitForFunction(() => { const y = window.scrollY, was = window.__y; window.__y = y; return y === was }, null, { polling: 300 })
  check('and reaches the end', /If it’s a yes/.test(await text(deck, '#next')) && await deck.locator('#next h2').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight }))

  console.log('\nTHE ANIMATIONS FOLLOW THE SCROLL')
  await deck.emulateMedia({ reducedMotion: 'no-preference' })
  /* the Build step: its count of checks passed goes from 0 to 24 and nowhere else */
  const build = deck.locator('.dk-steps__stage .dk-scene__in').nth(2)
  const count = () => build.locator('.pass b').textContent()
  const to = async (q) => {
    await deck.evaluate((k) => {
      const e = document.querySelector('#step-build'), b = e.getBoundingClientRect()
      window.scrollTo({ top: b.top + scrollY + (b.height - innerHeight) * k, behavior: 'instant' })
    }, q)
    await deck.waitForTimeout(900)
  }
  await to(0.02); const first = await count()
  await deck.waitForTimeout(1500); const waited = await count()
  await to(0.95); const done = await count()
  await to(0.02); const back = await count()
  check('forward plays it, back rewinds it', first === '0 / 24' && done === '24 / 24' && back === first, [first, done, back].join(', '))
  check('and stopping stops it', waited === first, `${first} then ${waited}`)
  await deck.evaluate(() => { const b = document.querySelector('#step-map').getBoundingClientRect(); window.scrollTo({ top: b.top + scrollY + b.height - innerHeight - 40, behavior: 'instant' }) })
  await deck.waitForTimeout(300)
  await deck.keyboard.press('PageDown'); await deck.waitForTimeout(6000)
  const seen = await build.evaluate((e) => Number(getComputedStyle(e).opacity))
  check('a click plays the next one and rests on the finished picture', (await count()) === '24 / 24' && seen === 1, `${await count()}, ${seen}`)
  const cut = await deck.locator('.dk-scene .f-stage').evaluateAll((all) => all.filter((e) => getComputedStyle(e).overflow !== 'visible' || getComputedStyle(e.closest('.dk-scene__in')).maskImage !== 'none').length)
  check('no animation is cut at the edge of its box', cut === 0, cut)
  await deck.emulateMedia({ reducedMotion: 'reduce' })
  await deck.evaluate(() => document.querySelector('#step-build').scrollIntoView({ block: 'center', behavior: 'instant' }))
  await deck.waitForTimeout(400)
  check('with motion off it is the finished picture, still', (await count()) === '24 / 24' && await build.evaluate((e) => getComputedStyle(e).opacity === '1'), await count())
  await deck.emulateMedia({ reducedMotion: 'no-preference' })

  console.log('\nSMALL SCREENS')
  for (const [name, p] of [['deck', deck], ['calculator', calc], ['CRM view', crm]]) {
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200)
    const w = await p.evaluate(() => document.documentElement.scrollWidth)
    check(`the ${name} fits a phone`, w <= 390, w)
  }
  check('no errors along the way', errors.length === 0, errors.join(' | '))
} catch (e) {
  check('ran to the end', false, e.message.split('\n')[0])
}
await browser.close()
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
