/* ============================================================
   The sales-call calculator's arithmetic, worked through by hand.

   These numbers go in front of a prospect on a call, and
   business/12-pricing/roi-worksheet.md rests the whole method on them
   being checkable. Every expected value here is written out as the sum
   somebody would do on paper, not copied from the code's answer.

   Usage: node scripts/check-roi.mjs
   ============================================================ */
import { blankRoi, down, exampleRoi, employedCost, hourCost, money, num, row, workOut, WEEKS, HOURS_YEAR } from '../src/lib/roi.js'

let pass = 0, fail = 0
const near = (a, b, by = 0.01) => Math.abs(a - b) <= by
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail !== '' ? ` — ${detail}` : ''}`) }
}
const line = (w, id) => w.lines.find((l) => l.id === id)?.value ?? 0
const make = (o) => ({ ...blankRoi(), ...o })

console.log('\nWHAT A PERSON COSTS')
const c = employedCost(30000)
check('NI is 15% above £5,000', near(c.ni, 3750), c.ni)
check('pension is 3% of pay above £6,240', near(c.pension, 712.8), c.pension)
check('pension stops at £50,270', near(employedCost(80000).pension, 1320.9), employedCost(80000).pension)
check('no NI below the threshold', employedCost(4000).ni === 0)
check('a year is 46.4 weeks of 37.5 hours', near(HOURS_YEAR, 1740))
check('£30,000 comes out near the house £20 an hour', near(hourCost(30000), 34462.8 / 1740), hourCost(30000))
check('no salary falls back to £20', hourCost('') === 20)

console.log('\nTHE HOUSE EXAMPLE (roi-worksheet.md)')
/* 12 hours a month down to 2, at £20: £200 a month, £2,400 a year. Entered
   here as hours a week over the 46.4 weeks somebody works. */
const house = workOut(make({ time: [row.time({ now: (12 * 12) / WEEKS, after: (2 * 12) / WEEKS })] }))
check('12 hours a month down to 2 at £20 is £2,400 a year', near(house.worth.all, 2400), house.worth.all)
check('and the £20 is flagged as assumed', house.assumedRate)

check('nothing counts until "what is left" is answered', workOut(make({ time: [row.time({ now: '10' })], outside: [row.outside({ now: '500' })] })).worth.all === 0)

console.log('\nEACH KIND OF SAVING')
const tools = workOut(make({ tools: [row.tools({ price: '40', seats: '3', after: '1' })] }))
check('two seats at £40 a month is £960 a year', near(line(tools, 'tools'), 960), line(tools, 'tools'))
const outside = workOut(make({ outside: [row.outside({ now: '£1,200', after: '200' })] }))
check('paid help from £1,200 to £200 is £12,000 a year', near(line(outside, 'outside'), 12000))
const hire = workOut(make({ hire: [row.hire({ salary: '30000', months: '6', fee: '2000' })] }))
check('a £30,000 hire put off for six months is half its full cost', near(line(hire, 'hire'), 17230), line(hire, 'hire'))
check('the recruitment fee is kept apart, as a one-off', near(hire.fees, 2000) && near(hire.worth.all, 17230))

console.log('\nNOTHING COUNTED TWICE')
const both = make({
  time: [row.time({ people: '1', now: '37.5', after: '0', salary: '30000' })],
  hire: [row.hire({ salary: '30000', months: '6' })],
})
const b = workOut(both)
check('hours that cover the hire are not worth money again', near(line(b, 'time'), 17230), line(b, 'time'))
check('so both together are worth one person, not one and a half', near(b.worth.all, 34460), b.worth.all)
check('and it says how much of the hire the hours really cover', b.hours.covers === 1 && near(workOut({ ...both, hire: [row.hire({ salary: '30000', people: '2' })] }).hours.covers, 0.5))
const more = workOut({ ...both, hire: [row.hire({ salary: '30000', people: '3' })] })
check('and time never goes below nothing', line(more, 'time') === 0)

console.log('\nMORE SALES, ONLY WHEN ASKED FOR')
const growth = { customer: { value: '1000', margin: '40', win: '25' }, sales: { missed: '20', saved: '8' } }
check('off by default', workOut(make(growth)).worth.all === 0)
const s = workOut(make({ ...growth, on: { sales: true, ads: false } }))
check('8 saved, 1 in 4 won, £400 profit each: £9,600 a year', near(line(s, 'sales'), 9600), line(s, 'sales'))
check('no margin, no figure: turnover is never shown as profit',
  workOut(make({ ...growth, customer: { value: '1000', margin: '', win: '25' }, on: { sales: true } })).worth.all === 0)
check('cannot save more than were missed',
  near(line(workOut(make({ ...growth, sales: { missed: '5', saved: '50' }, on: { sales: true } })), 'sales'), 6000))
const ads = workOut(make({
  customer: growth.customer, on: { ads: true },
  ads: { spend: '1000', leads: '20', spendAfter: '1000', leadsAfter: '30', newLeads: '', newCost: '' },
}))
check('ten more leads from the same spend: 30 customers, £12,000', near(line(ads, 'ads'), 12000), line(ads, 'ads'))
check('cost of a lead falls from £50 to £33', near(ads.ads.leadNow, 50) && near(ads.ads.leadAfter, 33.33))
check('cost of a customer falls from £200 to £133', near(ads.ads.customerNow, 200) && near(ads.ads.customerAfter, 133.33))
const loss = workOut(make({
  customer: growth.customer, on: { ads: true }, count: 50,
  ads: { newLeads: '1', newCost: '500' },
}))
check('lead generation that costs more than it earns shows as a loss, in full', near(loss.worth.all, 1200 - 6000), loss.worth.all)

console.log('\nWHAT IT COSTS, AND WHEN IT PAYS BACK')
const priced = (o = {}) => make({
  outside: [row.outside({ now: '1000', after: '0' })],
  cost: { build: '3000', monthly: '200', running: '50', live: '2' }, ...o,
})
const p = workOut(priced())
check('a year is worth £12,000 less £3,000 to run', near(p.net.year, 9000), p.net.year)
check('first year: ten working months at £750, less the build', near(p.net.first, 4500), p.net.first)
check('three years: 34 months at £750, less the build', near(p.net.three, 22500), p.net.three)
check('paid back in month 6: two to build, four at £750', p.net.payback === 6, p.net.payback)
const half = workOut(priced({ count: 50 }))
check('counting half: £500 a month less £250, so month 14', half.net.payback === 14, half.net.payback)
check('and the cost is never halved', near(half.net.year, 3000), half.net.year)
const never = workOut(priced({ cost: { build: '3000', monthly: '1100', running: '', live: '1' } }))
check('says so when it never pays back', never.net.payback === null && never.net.year < 0)
check('no price, no payback claim', workOut(priced({ cost: { build: '', monthly: '', running: '', live: '1' } })).net.payback === null)
const mixed = workOut(priced({ time: [row.time({ now: '10', after: '0' })] }))
check('cash alone takes longer than cash and time', mixed.net.cashPayback === 6 && mixed.net.payback < 6, `${mixed.net.payback} / ${mixed.net.cashPayback}`)
const fee = workOut(make({ hire: [row.hire({ fee: '2000' })], cost: { build: '2000', monthly: '', running: '', live: '1' } }))
check('a saved fee is counted once', near(fee.net.series[2], 0) && near(fee.net.series[36], 0), fee.net.series[36])

console.log('\nWHAT IS SHOWN')
check('money rounds down', money(12399.9) === '£12,399' && down(12399) === 12390 && down(2399.9999999) === 2400)
check('a loss rounds down too', down(-1231) === -1240 && money(-1240) === '−£1,240', money(-1240))
const many = workOut({ ...exampleRoi(), count: 75, on: { sales: true, ads: false }, customer: { value: '333', margin: '37', win: '21' }, sales: { missed: '9', saved: '7' } })
check('the lines shown add up to the total shown', many.lines.every((l) => l.value % 10 === 0) && many.lines.reduce((a, l) => a + l.value, 0) === many.worth.all, many.worth.all)
check('typed numbers are read as typed', num('£1,200') === 1200 && num('12%') === 12 && num('') === 0 && num('-5') === 5)
check('an empty calculator says nothing', workOut(blankRoi()).any === false && workOut(blankRoi()).worth.all === 0)
check('the example is marked as one', exampleRoi().example === true && workOut(exampleRoi()).any)
const e = workOut(exampleRoi())
check('the example is modest: pays back inside its first year', e.net.payback > 2 && e.net.payback < 12, `${e.net.payback} ${money(e.net.year)}`)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
