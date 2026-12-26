/* ============================================================
   WHAT IT COULD BE WORTH — the arithmetic behind the sales-call
   calculator (/crm/calculator) and the "worth" part of the deck.

   Pure: no React, no storage, no dates. scripts/check-roi.mjs works
   every rule below through by hand (npm run test:roi).

   It is the worksheet in business/12-pricing/roi-worksheet.md, widened
   from one task to the whole picture, and it keeps that file's rules:

   - Their numbers, not ours. Nothing is filled in for a prospect. The
     example is marked as one, and is never shown in a deck as theirs.
   - What is left is asked for, never assumed to be nothing: every
     saving is a "now" and an "after".
   - Every rounding goes down, once, on each line of the answer.
   - Expected, not promised.

   Three kinds of worth, never blurred into one without saying so:
     cash    money that stops leaving the bank: a hire put off, paid
             help, subscriptions
     time    hours handed back, at what an hour of that person costs.
             Real, but it only becomes money if the time is used
     growth  profit (not turnover) on customers they would not have had
   ============================================================ */

/* What an employee costs on top of the salary, tax year 2026 to 2027.
   - Employer National Insurance: 15% above £5,000 a year. GOV.UK, "Rates
     and thresholds for employers 2026 to 2027".
   - Workplace pension: the legal minimum, 3% of pay between £6,240 and
     £50,270. GOV.UK, "Workplace pensions: what you, your employer and the
     government pay", and the 2026/27 thresholds review.
   A small employer may owe less NI than this: the Employment Allowance
   takes up to £10,500 a year off the bill. The page says so.
   CHECK THESE EACH APRIL. */
export const EMPLOYER = {
  year: '2026/27',
  niRate: 0.15, niFrom: 5000, allowance: 10500,
  pensionRate: 0.03, pensionFrom: 6240, pensionTo: 50270,
}
/* 52 weeks less the 5.6 weeks' statutory holiday, 37.5 hours a week. */
export const WEEKS = 52 - 5.6
export const HOURS_YEAR = WEEKS * 37.5
/* The house figure for an hour when nobody gives a salary
   (roi-worksheet.md, question 15). Labelled as an assumption wherever used. */
export const FALLBACK_HOUR = 20

/** A typed number: "£1,200", "12%", "" and undefined are all fine. Never negative. */
export function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** What a salary costs the business in a year. */
export function employedCost(salary) {
  const s = num(salary)
  if (!s) return { salary: 0, ni: 0, pension: 0, total: 0 }
  const ni = Math.max(0, s - EMPLOYER.niFrom) * EMPLOYER.niRate
  const pension = Math.max(0, Math.min(s, EMPLOYER.pensionTo) - EMPLOYER.pensionFrom) * EMPLOYER.pensionRate
  return { salary: s, ni, pension, total: s + ni + pension }
}

/** What an hour of that person costs, over the hours they actually work. */
export function hourCost(salary) {
  const { total } = employedCost(salary)
  return total ? total / HOURS_YEAR : FALLBACK_HOUR
}

const id = () => Math.random().toString(36).slice(2, 8)
export const row = {
  time: (o = {}) => ({ id: id(), task: '', people: '1', now: '', after: '', salary: '', ...o }),
  hire: (o = {}) => ({ id: id(), role: '', people: '1', salary: '', fee: '', months: '12', ...o }),
  outside: (o = {}) => ({ id: id(), what: '', now: '', after: '', ...o }),
  tools: (o = {}) => ({ id: id(), name: '', price: '', seats: '1', after: '0', ...o }),
}

/** A calculator with nothing in it. Sales and marketing are off until asked for. */
export const blankRoi = () => ({
  example: false,
  basis: '',
  count: 100,
  on: { sales: false, ads: false },
  time: [row.time()],
  hire: [row.hire()],
  outside: [row.outside()],
  tools: [row.tools()],
  customer: { value: '', margin: '', win: '' },
  sales: { missed: '', saved: '' },
  ads: { spend: '', leads: '', spendAfter: '', leadsAfter: '', newLeads: '', newCost: '' },
  cost: { build: '', monthly: '', running: '', live: '1' },
})

/** An invented business, for showing how the page works. Never anybody's figures. */
export const exampleRoi = () => ({
  ...blankRoi(),
  example: true,
  time: [
    row.time({ task: 'Writing up calls and follow-ups', people: '2', now: '5', after: '1', salary: '32000' }),
    row.time({ task: 'Weekly numbers', people: '1', now: '3', after: '0.5', salary: '45000' }),
  ],
  hire: [row.hire({ role: 'Part-time administrator', people: '1', salary: '14000', fee: '', months: '6' })],
  outside: [row.outside({ what: 'Call answering service', now: '180', after: '0' })],
  tools: [
    row.tools({ name: 'Note taker', price: '15', seats: '3', after: '0' }),
    row.tools({ name: 'Old CRM', price: '40', seats: '3', after: '0' }),
  ],
  cost: { build: '4000', monthly: '400', running: '40', live: '2' },
})

/** Down to the ten pounds below (a loss too), with a hair of tolerance so that
    2,400 worked out as 2,399.9999 is still 2,400. */
export const down = (v) => Math.floor(v / 10 + 1e-6) * 10

const sum = (list, fn) => list.reduce((a, x) => a + fn(x), 0)

/**
 * The whole picture.
 * @returns annual worth by kind and by line, the cost, and the month by month
 *          position. Yearly figures are a full year of it running.
 */
export function workOut(r) {
  const share = [50, 75, 100].includes(r.count) ? r.count / 100 : 1

  /* --- hours, and what they cost --- */
  const time = r.time.map((t) => {
    /* no "after" yet, nothing counted: no job goes to nothing by default */
    const hours = t.after === '' ? 0 : num(t.people) * Math.max(0, num(t.now) - num(t.after)) * WEEKS
    const rate = hourCost(t.salary)
    return { id: t.id, label: t.task || 'A task', hours, rate, assumed: !num(t.salary), value: hours * rate }
  })
  const hoursAll = sum(time, (t) => t.hours)
  const timeAll = sum(time, (t) => t.value)

  /* --- a hire put off --- */
  const hire = r.hire.map((h) => {
    const part = Math.min(12, num(h.months)) / 12
    const each = employedCost(h.salary)
    return {
      id: h.id, label: h.role || 'A hire', each,
      hours: num(h.people) * part * HOURS_YEAR * (each.total ? 1 : 0),
      value: num(h.people) * part * each.total,
      fee: num(h.people) * num(h.fee),
    }
  })
  const hireAll = sum(hire, (h) => h.value)
  const fees = sum(hire, (h) => h.fee)

  /* The hours are what cover the hire, so they are not counted again. Which
     task's hours they are cannot be known, so the overlap comes off evenly.
     A part-time hire is compared on hours at a full-time week, which takes
     off more rather than less. */
  const hireHours = sum(hire, (h) => h.hours)
  const overlap = Math.min(hoursAll, hireHours)
  const timeNet = hoursAll ? timeAll * (1 - overlap / hoursAll) : 0

  /* --- paid help and subscriptions --- */
  const outsideAll = sum(r.outside, (o) => (o.after === '' ? 0 : (num(o.now) - num(o.after)) * 12))
  const toolsAll = sum(r.tools, (t) => num(t.price) * (num(t.seats) - num(t.after)) * 12)

  /* --- customers they would not have had. Profit, not turnover: no margin,
     no figure. --- */
  const win = Math.min(100, num(r.customer.win)) / 100
  const profitEach = num(r.customer.value) * Math.min(100, num(r.customer.margin)) / 100
  const salesCustomers = r.on.sales ? Math.min(num(r.sales.missed), num(r.sales.saved)) * win * 12 : 0
  const salesAll = salesCustomers * profitEach

  /* The same enquiries, whatever brought them: an advert's extra leads are
     won at the rate they win leads today, and the change in what is spent
     comes off the profit. */
  const a = r.ads
  const adLeads = num(a.leadsAfter) ? num(a.leadsAfter) - num(a.leads) : 0
  const adSpend = num(a.spendAfter) ? num(a.spendAfter) - num(a.spend) : 0
  const adsCustomers = r.on.ads ? (adLeads + num(a.newLeads)) * win * 12 : 0
  const adsAll = r.on.ads ? adsCustomers * profitEach - (adSpend + num(a.newCost)) * 12 : 0
  const per = (spend, leads) => (spend && leads ? spend / leads : 0)
  const ads = {
    leadNow: per(num(a.spend), num(a.leads)),
    leadAfter: per(num(a.spendAfter) || num(a.spend), num(a.leadsAfter)),
    customerNow: win ? per(num(a.spend), num(a.leads)) / win : 0,
    customerAfter: win ? per(num(a.spendAfter) || num(a.spend), num(a.leadsAfter)) / win : 0,
  }

  /* Only a gain is scaled back. Something that costs more than it brings in
     counts in full, whatever share is being counted. */
  const count = (v) => down(v > 0 ? v * share : v)
  const lines = [
    { id: 'hire', kind: 'cash', label: 'A hire you can put off', value: count(hireAll) },
    { id: 'outside', kind: 'cash', label: 'Paid help you stop needing', value: count(outsideAll) },
    { id: 'tools', kind: 'cash', label: 'Subscriptions you cancel', value: count(toolsAll) },
    { id: 'time', kind: 'time', label: 'Hours handed back', value: count(timeNet) },
    { id: 'sales', kind: 'growth', label: 'Enquiries you stop losing', value: count(salesAll) },
    { id: 'ads', kind: 'growth', label: 'Marketing that works harder', value: count(adsAll) },
  ].filter((l) => l.value !== 0)
  const of = (kind) => sum(lines.filter((l) => l.kind === kind), (l) => l.value)
  const worth = { cash: of('cash'), time: of('time'), growth: of('growth') }
  worth.all = worth.cash + worth.time + worth.growth

  /* --- what it costs --- */
  const build = num(r.cost.build)
  const month = num(r.cost.monthly) + num(r.cost.running)
  const live = Math.min(12, num(r.cost.live))
  const priced = build > 0 || num(r.cost.monthly) > 0

  /* Month by month for three years: the build paid at the start, nothing
     back until it is live, then a twelfth of the year's worth less the
     monthly cost. A recruitment fee not paid counts once, at go-live. */
  const run = (yearly) => {
    const out = [-build]
    for (let m = 1; m <= 36; m++) {
      const working = Math.max(0, Math.min(1, m - live))
      const once = m > live && m - 1 <= live ? count(fees) : 0
      out.push(out[m - 1] + working * (yearly / 12 - month) + once)
    }
    return out
  }
  const back = (series) => { const i = series.findIndex((v, m) => m > 0 && v >= 0); return i > 0 ? i : null }
  const series = run(worth.all)
  const cashSeries = run(worth.cash)

  return {
    any: lines.length > 0 || fees > 0,
    share, lines, worth, fees: count(fees),
    time, hire,
    /* covers: how much of the hire's hours the saved ones make up, 0 to 1.
       Below 1 the hire is not honestly put off by the hours alone. */
    hours: { year: hoursAll * share, week: (hoursAll * share) / WEEKS, overlap, covers: hireHours && hoursAll ? overlap / hireHours : null },
    customers: { sales: salesCustomers * share, ads: adsCustomers * share },
    ads, assumedRate: time.some((t) => t.assumed && t.hours > 0),
    cost: { build, month, year: month * 12, live, priced },
    net: {
      year: worth.all - month * 12,
      first: series[12], three: series[36], series, cashSeries,
      payback: priced && build ? back(series) : null,
      cashPayback: priced && build ? back(cashSeries) : null,
    },
  }
}

/** Money for the page. Never rounded up: pence are dropped. The savings are
    already in whole tens, so what is shown always adds up to the total shown. */
export function money(v) {
  const n = Math.floor(v + 1e-6)
  return `${n < 0 ? '−' : ''}£${Math.abs(n).toLocaleString('en-GB')}`
}
export const whole = (v) => Math.floor(v + 1e-6).toLocaleString('en-GB')
