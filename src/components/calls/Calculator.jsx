import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../ui/index.jsx'
import LitGround from '../LitGround.jsx'
import { EMPLOYER, FALLBACK_HOUR, blankRoi, down, employedCost, exampleRoi, money, num, row, whole, workOut } from '../../lib/roi.js'

/* ============================================================
   THE CALCULATOR — filled in with the prospect, on a shared screen.

   Left, what they tell you; right, what it adds up to, live. The sums are
   lib/roi.js. It opens empty: business/12-pricing/roi-worksheet.md, rule 2,
   "their numbers, not yours". The example is there for showing how it
   works before they start, says that it is one, and never reaches a deck.
   ============================================================ */

/* A number with its unit in the box. The words above it are its label. */
function Num({ label, value, onChange, pre, post, w = 6, hint }) {
  return (
    <label className="rc-f" style={{ '--w': `${w}rem` }}>
      <span className="rc-f__l">{label}</span>
      <span className="rc-f__box">
        {pre && <i aria-hidden="true">{pre}</i>}
        <input inputMode="decimal" value={value} placeholder={hint || '0'} onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))} />
        {post && <i aria-hidden="true">{post}</i>}
      </span>
    </label>
  )
}
function Txt({ label, value, onChange, hint }) {
  return (
    <label className="rc-f rc-f--txt">
      <span className="rc-f__l">{label}</span>
      <span className="rc-f__box"><input value={value} placeholder={hint} onChange={(e) => onChange(e.target.value)} /></span>
    </label>
  )
}

/* One group of rows: the question, the rows, what they come to a year. */
function Rows({ n, title, ask, list, make, onList, children, total, add }) {
  const set = (id, patch) => onList(list.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  return (
    <section className="rc-g" aria-labelledby={`rc-${n}`}>
      <div className="rc-g__head">
        <h2 id={`rc-${n}`}><span aria-hidden="true">{n}</span>{title}</h2>
        <output>{down(total) ? `${money(down(total))} a year` : ''}</output>
      </div>
      <p className="rc-g__ask">{ask}</p>
      <ul className="rc-rows">
        {list.map((r, i) => (
          <li key={r.id} className="rc-row">
            <div className="rc-row__f">{children(r, (patch) => set(r.id, patch))}</div>
            {list.length > 1 && (
              <button type="button" className="rc-x" aria-label={`Remove row ${i + 1} from ${title}`} onClick={() => onList(list.filter((x) => x.id !== r.id))}>×</button>
            )}
          </li>
        ))}
      </ul>
      <button type="button" className="rc-add" onClick={() => onList([...list, make()])}>+ {add}</button>
    </section>
  )
}

function Switch({ on, onChange, title, children }) {
  return (
    <label className={`rc-sw ${on ? 'is-on' : ''}`}>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="rc-sw__t" aria-hidden="true" />
      <span><b>{title}</b>{children}</span>
    </label>
  )
}

export default function Calculator({ call, onSave }) {
  const r = call.roi
  const out = useMemo(() => workOut(r), [r])
  const set = (patch) => onSave({ ...call, roi: { ...r, ...patch } })
  const sub = (key) => (patch) => set({ [key]: { ...r[key], ...patch } })
  const rowSum = (list, key) => list.reduce((a, x) => a + x[key], 0)
  const who = call.company || 'your business'

  return (
    <div className="lit rc">
      <LitGround story="quiet" />
      <header className="rc-bar">
        <Logo size={20} />
        <span className="rc-bar__who">{call.company ? `Worked out with ${call.company}` : 'What it could be worth'}</span>
        <div className="rc-bar__do">
          {r.example
            ? <button type="button" className="rc-link" onClick={() => set(blankRoi())}>Clear the example</button>
            : <button type="button" className="rc-link" onClick={() => { if (!out.any || window.confirm('Replace these figures with the example?')) set(exampleRoi()) }}>Show an example</button>}
          <Link className="btn btn--ghost btn--sm" to={`/crm/deck/${call.id}`}><span className="lbl">Open the deck</span></Link>
        </div>
      </header>

      <main className="rc-main">
        <div className="rc-form">
          <h1>What could it be worth to {who}<span className="dot" /></h1>
          <p className="rc-lede">Your figures, not ours. A rough answer is fine: we round down.</p>
          {r.example && <p className="rc-eg" role="status"><b>Example figures.</b> An invented business, to show how this works.</p>}

          <Rows n={1} title="Time" add="another job" ask="Which jobs come round every week, and how long do they take? Something is always left, even if it’s only checking."
            list={r.time} make={row.time} onList={(time) => set({ time })} total={rowSum(out.time, 'value')}>
            {(x, on) => (
              <>
                <Txt label="The job" value={x.task} hint="Writing up calls" onChange={(task) => on({ task })} />
                <Num label="People" value={x.people} w={4} onChange={(people) => on({ people })} />
                <Num label="Hours each a week" value={x.now} post="hrs" w={6.5} onChange={(now) => on({ now })} />
                <Num label="What’s left after" value={x.after} post="hrs" hint="?" onChange={(after) => on({ after })} />
                <Num label="Their salary" value={x.salary} pre="£" w={7.5} hint="optional" onChange={(salary) => on({ salary })} />
              </>
            )}
          </Rows>

          <Rows n={2} title="A hire you could put off" add="another role" ask="Were you about to take someone on to keep up?"
            list={r.hire} make={row.hire} onList={(hire) => set({ hire })} total={rowSum(out.hire, 'value')}>
            {(x, on) => {
              const c = employedCost(x.salary)
              return (
                <>
                  <Txt label="The role" value={x.role} hint="Sales administrator" onChange={(role) => on({ role })} />
                  <Num label="How many" value={x.people} w={4} onChange={(people) => on({ people })} />
                  <Num label="Salary" value={x.salary} pre="£" w={7.5} onChange={(salary) => on({ salary })} />
                  <Num label="Months put off" value={x.months} w={5.5} onChange={(months) => on({ months })} />
                  <Num label="Recruitment fee" value={x.fee} pre="£" w={7} onChange={(fee) => on({ fee })} />
                  {c.total > 0 && (
                    <p className="rc-row__note">
                      Really costs {money(c.total)} a year: {money(c.salary)} salary, {money(c.ni)} National Insurance, {money(c.pension)} pension.
                    </p>
                  )}
                </>
              )
            }}
          </Rows>
          {out.hours.covers != null && (
            <p className="rc-covers">
              {out.hours.covers >= 1
                ? 'The hours saved in part 1 cover this, so they aren’t counted again.'
                : `The hours saved in part 1 cover about ${Math.floor(out.hours.covers * 100)}% of this, so they aren’t counted again. Could the rest wait?`}
            </p>
          )}

          <Rows n={3} title="Paid help" add="something else" ask="Temps, overtime, an answering service, a virtual assistant, an agency."
            list={r.outside} make={row.outside} onList={(outside) => set({ outside })} total={r.outside.reduce((a, o) => a + (o.after === '' ? 0 : (num(o.now) - num(o.after)) * 12), 0)}>
            {(x, on) => (
              <>
                <Txt label="What you pay for" value={x.what} hint="Call answering" onChange={(what) => on({ what })} />
                <Num label="A month, now" value={x.now} pre="£" w={7} onChange={(now) => on({ now })} />
                <Num label="What’s left after" value={x.after} pre="£" w={7} hint="?" onChange={(after) => on({ after })} />
              </>
            )}
          </Rows>

          <Rows n={4} title="Subscriptions" add="another subscription" ask="What do you pay for that this would replace, or that you’d need fewer seats of?"
            list={r.tools} make={row.tools} onList={(tools) => set({ tools })} total={r.tools.reduce((a, t) => a + num(t.price) * (num(t.seats) - num(t.after)) * 12, 0)}>
            {(x, on) => (
              <>
                <Txt label="The tool" value={x.name} hint="Note taker" onChange={(name) => on({ name })} />
                <Num label="Each seat, a month" value={x.price} pre="£" w={7} onChange={(price) => on({ price })} />
                <Num label="Seats now" value={x.seats} w={5} onChange={(seats) => on({ seats })} />
                <Num label="Seats after" value={x.after} w={5} onChange={(after) => on({ after })} />
              </>
            )}
          </Rows>

          <section className="rc-g rc-g--opt" aria-label="More sales and marketing">
            <Switch on={r.on.sales} title="More sales" onChange={(sales) => sub('on')({ sales })}>Enquiries that go unanswered or cold</Switch>
            <Switch on={r.on.ads} title="Marketing" onChange={(ads) => sub('on')({ ads })}>Ad spend and lead generation</Switch>

            {(r.on.sales || r.on.ads) && (
              <div className="rc-box">
                <h3>A customer of yours</h3>
                <div className="rc-row__f">
                  <Num label="Spends in a year" value={r.customer.value} pre="£" w={8} onChange={(value) => sub('customer')({ value })} />
                  <Num label="Of which is profit" value={r.customer.margin} post="%" w={6} onChange={(margin) => sub('customer')({ margin })} />
                  <Num label="Enquiries you win" value={r.customer.win} post="%" w={6} onChange={(win) => sub('customer')({ win })} />
                </div>
                <p className="rc-row__note">We count the profit, never the turnover. All three are needed.</p>
              </div>
            )}
            {r.on.sales && (
              <div className="rc-box">
                <h3>Enquiries you lose</h3>
                <div className="rc-row__f">
                  <Num label="Missed or gone cold, a month" value={r.sales.missed} w={7} onChange={(missed) => sub('sales')({ missed })} />
                  <Num label="How many you’d save" value={r.sales.saved} w={7} onChange={(saved) => sub('sales')({ saved })} />
                </div>
              </div>
            )}
            {r.on.ads && (
              <>
                <div className="rc-box">
                  <h3>Adverts</h3>
                  <div className="rc-row__f">
                    <Num label="Spend a month, now" value={r.ads.spend} pre="£" w={7.5} onChange={(spend) => sub('ads')({ spend })} />
                    <Num label="Leads a month, now" value={r.ads.leads} w={6} onChange={(leads) => sub('ads')({ leads })} />
                    <Num label="Spend after" value={r.ads.spendAfter} pre="£" w={7.5} hint="same" onChange={(spendAfter) => sub('ads')({ spendAfter })} />
                    <Num label="Leads after" value={r.ads.leadsAfter} w={6} hint="same" onChange={(leadsAfter) => sub('ads')({ leadsAfter })} />
                  </div>
                  {out.ads.customerNow > 0 && (
                    <p className="rc-row__note">
                      A lead costs you {money(out.ads.leadNow)} and a customer {money(out.ads.customerNow)}.
                      {out.ads.customerAfter > 0 && ` After: ${money(out.ads.leadAfter)} and ${money(out.ads.customerAfter)}.`}
                    </p>
                  )}
                </div>
                <div className="rc-box">
                  <h3>New lead generation</h3>
                  <div className="rc-row__f">
                    <Num label="New leads a month" value={r.ads.newLeads} w={6} onChange={(newLeads) => sub('ads')({ newLeads })} />
                    <Num label="What it costs a month" value={r.ads.newCost} pre="£" w={7.5} onChange={(newCost) => sub('ads')({ newCost })} />
                  </div>
                </div>
              </>
            )}
          </section>

          <section className="rc-g" aria-labelledby="rc-cost">
            <div className="rc-g__head"><h2 id="rc-cost"><span aria-hidden="true">£</span>What it costs</h2></div>
            <p className="rc-g__ask">One price to build it, one a month to look after it. Leave these empty until there’s a price to talk about.</p>
            <div className="rc-row"><div className="rc-row__f">
              <Num label="To build, once" value={r.cost.build} pre="£" w={8} onChange={(build) => sub('cost')({ build })} />
              <Num label="n.abl, a month" value={r.cost.monthly} pre="£" w={7} onChange={(monthly) => sub('cost')({ monthly })} />
              <Num label="Other running costs, a month" value={r.cost.running} pre="£" w={8} onChange={(running) => sub('cost')({ running })} />
              <Num label="Months until it’s live" value={r.cost.live} w={6} onChange={(live) => sub('cost')({ live })} />
            </div></div>
          </section>
        </div>

        <Answer r={r} out={out} set={set} />
      </main>
    </div>
  )
}

const KIND = { cash: 'Money you stop spending', time: 'Time you get back', growth: 'Extra profit' }
const COUNTS = [[100, 'All of it'], [75, 'Three quarters'], [50, 'Half']]
const BASIS = [['', 'Not said'], ['measured', 'Measured'], ['doer', 'Estimated by whoever does the job'], ['other', 'Estimated by someone else']]

function Answer({ r, out, set }) {
  const { worth, net, cost } = out
  const top = cost.priced ? net.year : worth.all
  const most = Math.max(1, ...out.lines.map((l) => Math.abs(l.value)))
  return (
    <aside className="rc-out" aria-label="What it adds up to">
      {!out.any ? (
        <div className="rc-empty"><p>Fill in one row and it adds up here.</p></div>
      ) : (
        <>
          <p className="rc-out__k">{cost.priced ? 'Better off by, after our fees' : 'Worth to you'}</p>
          <p className={`rc-out__n ${top < 0 ? 'is-down' : ''}`} aria-live="polite">{money(top)}<small>a year</small></p>

          <dl className="rc-kinds">
            {['cash', 'time', 'growth'].filter((k) => Math.abs(worth[k]) >= 1).map((k) => (
              <div key={k}>
                <dt>{KIND[k]}{k === 'time' && <small>{whole(out.hours.week)} hours a week</small>}</dt>
                <dd>{money(worth[k])}</dd>
              </div>
            ))}
            {out.hours.year > 0 && Math.abs(worth.time) < 1 && <div><dt>{KIND.time}<small>{whole(out.hours.week)} hours a week</small></dt><dd>{out.hours.covers >= 1 ? 'covers the hire' : 'goes towards the hire'}</dd></div>}
            {cost.priced && <div className="is-cost"><dt>What it costs to run<small>{money(cost.month)} a month</small></dt><dd>−{money(cost.year)}</dd></div>}
          </dl>

          {out.lines.length > 1 && (
            <div className="rc-bars">
              <h3>Where it comes from</h3>
              <ul>
                {[...out.lines].sort((a, b) => b.value - a.value).map((l) => (
                  <li key={l.id} className={l.value < 0 ? 'is-down' : ''}>
                    <span>{l.label}</span><b>{money(l.value)}</b>
                    <i style={{ width: `${Math.max(1, (Math.abs(l.value) / most) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cost.priced && cost.build > 0 && <Payback net={net} live={cost.live} />}

          <fieldset className="rc-seg">
            <legend>What if it only does part of this?</legend>
            {COUNTS.map(([v, l]) => (
              <label key={v} className={r.count === v ? 'is-on' : ''}>
                <input type="radio" name="rc-count" checked={r.count === v} onChange={() => set({ count: v })} />{l}
              </label>
            ))}
          </fieldset>

          <details className="rc-how">
            <summary>How this is worked out</summary>
            <ul>
              <li>Hours are valued at what that person costs you: salary, employer’s National Insurance and pension, over the 46.4 weeks a year they work.{out.assumedRate && ` Where there’s no salary we use £${FALLBACK_HOUR} an hour.`}</li>
              {out.hours.overlap > 0 && <li>{whole(out.hours.overlap)} of the hours saved are what lets you put the hire off, so they aren’t counted twice.</li>}
              {out.fees > 0 && <li>{money(out.fees)} in recruitment fees is saved once, so it is in the payback and not in the yearly figure.</li>}
              <li>National Insurance is {EMPLOYER.niRate * 100}% above £{EMPLOYER.niFrom.toLocaleString('en-GB')} and pension the legal minimum of {EMPLOYER.pensionRate * 100}%, for {EMPLOYER.year}. Many small employers pay less National Insurance, because the Employment Allowance takes off up to £{EMPLOYER.allowance.toLocaleString('en-GB')} a year.</li>
              {cost.priced && <li>After the first year: {money(net.first)} up. After three: {money(net.three)}.</li>}
            </ul>
            <label className="rc-basis">Where the figures came from
              <select className="input" value={r.basis} onChange={(e) => set({ basis: e.target.value })}>
                {BASIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </details>
          <p className="rc-out__fine">{r.example ? 'Example figures. ' : ''}What we’d expect from these figures, rounded down. Not a promise.</p>
        </>
      )}
    </aside>
  )
}

/* Where they stand, month by month: one line, so no legend. The build puts
   them below nothing, and the month it crosses is the answer. */
export function Payback({ net, live }) {
  const ref = useRef(null)
  const [at, setAt] = useState(null)
  const s = net.series
  const W = 420, H = 150, L = 46, R = 10, T = 12, B = 22
  const lo = Math.min(0, ...s), hi = Math.max(0, ...s), span = hi - lo || 1
  const x = (m) => L + (m / 36) * (W - L - R)
  const y = (v) => T + ((hi - v) / span) * (H - T - B)
  const d = s.map((v, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const short = (v) => (Math.abs(v) >= 1000 ? `${v < 0 ? '−' : ''}£${Math.floor(Math.abs(v) / 1000)}k` : money(v))
  const move = (e) => {
    const b = ref.current.getBoundingClientRect()
    setAt(Math.max(0, Math.min(36, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * 36))))
  }
  const key = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!by) return
    e.preventDefault()
    setAt((m) => Math.max(0, Math.min(36, (m ?? net.payback ?? 0) + by)))
  }
  const said = net.payback
    ? <>Paid back in month {net.payback}.{net.cashPayback !== net.payback && (net.cashPayback ? ` Counting only money you stop spending, month ${net.cashPayback}.` : ' On money you stop spending alone, it doesn’t within three years.')}</>
    : <>On these figures it doesn’t pay back within three years.</>
  return (
    <div className="rc-pay">
      <h3>{said}</h3>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} onKeyDown={key} onPointerMove={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        aria-label={`Your position month by month for three years: ${money(s[0])} at the start, ${money(s[12])} after a year, ${money(s[36])} after three.`}>
        {hi > 0 && <><line className="g" x1={L} x2={W - R} y1={y(hi)} y2={y(hi)} /><text x={L - 6} y={y(hi) + 4} textAnchor="end">{short(hi)}</text></>}
        <line className="z" x1={L} x2={W - R} y1={y(0)} y2={y(0)} /><text x={L - 6} y={y(0) + 4} textAnchor="end">£0</text>
        {lo < 0 && y(lo) - y(0) > 14 && <text x={L - 6} y={y(lo) + 4} textAnchor="end">{short(lo)}</text>}
        {[12, 24, 36].map((m) => <text key={m} x={x(m)} y={H - 6} textAnchor={m === 36 ? 'end' : 'middle'}>{m === 12 ? 'Year 1' : m === 24 ? 'Year 2' : 'Year 3'}</text>)}
        <path className="l" d={d} pathLength="1" />
        {net.payback && at == null && <circle className="p" cx={x(net.payback)} cy={y(s[net.payback])} r="5" />}
        {at != null && <><line className="c" x1={x(at)} x2={x(at)} y1={T} y2={H - B} /><circle className="p" cx={x(at)} cy={y(s[at])} r="5" /></>}
      </svg>
      <p className="rc-pay__tip" aria-live="polite">{at == null ? (live ? `Live after ${whole(live)} month${live === 1 ? '' : 's'}` : ' ') : `${at ? `Month ${at}` : 'The start'}: ${money(s[at])}`}</p>
    </div>
  )
}
