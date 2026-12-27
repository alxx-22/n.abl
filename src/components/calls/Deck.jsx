import { createRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo, useReducedMotion } from '../ui/index.jsx'
import LitGround from '../LitGround.jsx'
import { listen, map, buildIt, launch, improve } from '../film/cards.js'
import { watchWords } from '../products/words.js'
import { TIERS } from '../sections/Pricing.jsx'
import { PROOF } from '../sections/About.jsx'
import { money, num, whole } from '../../lib/roi.js'
import { picked, worthOf } from '../../lib/salesCalls.js'
import { PUBLIC, SERVICES } from './services.js'
import { Payback } from './Calculator.jsx'
import ScrollScene, { Draw, Pin, holdOf } from './ScrollScene.jsx'

/* ============================================================
   THE DECK — one prospect's, scrolled through on a shared screen.

   Made from the call prepared in the CRM (lib/salesCalls.js): their name,
   what they told us, the services picked for them, then how we'd get it
   live, which is the longest part because it is the part they ask about.

   Scrolls like a page and steps like a deck: the arrows, Page Up and Page
   Down or a clicker go a slide at a time. A slide with an animation holds
   still while the scroll plays it (ScrollScene.jsx); a step forward plays it
   through and stops on the finished picture. Nothing on it but their call.
   ============================================================ */

/* The five steps, as on the website (sections/Process.jsx), told for
   somebody about to start: what we do, what we need, what they have at the
   end of it. From business/14-delivery/onboarding-checklist.md and
   project-runbook.md. */
const STEPS = [
  { id: 'listen', title: 'Listen', scene: listen, we: 'Ask what takes longer than it should, and tell you if AI isn’t the answer.', you: 'Half an hour, and the job that annoys you most.', get: 'The scope and a fixed price, in writing.' },
  { id: 'map', title: 'Map', scene: map, we: 'Follow the job as it really runs today, and measure it.', you: 'Show us an ordinary week, awkward cases included.', get: 'A before-figure to judge us by.' },
  { id: 'build', title: 'Build', scene: buildIt, we: 'Build it around the tools you already use, and test it on your real cases.', you: 'A login for us, and a quick yes or no when we ask.', get: 'Something to try before it goes live.' },
  { id: 'launch', title: 'Launch', scene: launch, we: 'Go live alongside you, with a person checking its work.', you: 'The people who’ll use it, for one training session.', get: 'It’s working, and everyone knows how to use it.' },
  { id: 'improve', title: 'Run and improve', scene: improve, we: 'Watch it, fix it, and keep it current as AI changes.', you: 'Tell us what’s changed in the business.', get: 'A monthly report, and something that keeps getting better.' },
]

/* a chunk that arrives and leaves (products/words.js) */
const W = ({ as: Tag = 'div', className = '', children, ...rest }) => <Tag className={`w-rise ${className}`} data-word="" {...rest}>{children}</Tag>
const Part = ({ id, label, className = '', shield = '.7', children }) => (
  <section id={id} className={`dk-part ${className}`} data-stop="" aria-label={label}><div className="dk-in" data-shield={shield || undefined}>{children}</div></section>
)

export default function Deck({ call }) {
  const root = useRef(null)
  const reduced = useReducedMotion()
  const services = useMemo(() => picked(call, SERVICES), [call])
  const rest = PUBLIC.filter((s) => s.id !== 'bespoke' && !call.services.includes(s.id))
  const worth = useMemo(() => worthOf(call), [call])
  const on = (id) => call.parts[id]
  const heard = call.heard.filter((l) => l.trim())
  const needs = call.needs.filter((l) => l.trim())
  const next = call.next.filter((l) => l.trim())
  const price = call.showPrice && priceOf(call)
  const shape = `${services.map((s) => s.id).join()}|${heard.length}|${Boolean(call.goal)}|${needs.length}|${next.length}|${Boolean(worth)}|${JSON.stringify(call.parts)}`

  useEffect(() => watchWords(root.current, reduced), [reduced, shape])
  const nav = useSteps(root, reduced, shape)

  return (
    <div className="lit dk" ref={root}>
      <LitGround story="portal" />
      <header className="dk-top"><Logo size={20} />{call.company && <span>For {call.company}</span>}</header>

      <main>
        <Part id="start" label="Start" className="dk-cover">
          <W as="p"><span className="eyebrow">{call.company ? `Prepared for ${call.company}` : 'Prepared for you'}</span></W>
          <W as="h1"><span className="hero__ai">AI</span> built around {call.company || 'how you work'}<span className="dot" /></W>
          <W as="p" className="dk-lede">
            {call.contact ? `${call.contact}, here’s` : 'Here’s'} what we’d take off your plate, and how we’d get it live.
          </W>
        </Part>

        {on('heard') && (heard.length > 0 || call.goal) && (
          <Part id="heard" label="What you told us">
            <W as="p"><span className="eyebrow eyebrow--heat">What you told us</span></W>
            {heard.length > 0 && <ul className="dk-heard">{heard.map((l) => <W as="li" key={l}>{l}</W>)}</ul>}
            {call.goal && <W className="dk-goal"><span>What good looks like</span><p>{call.goal}</p></W>}
          </Part>
        )}

        {services.length > 0 && (
          <Part id="plan" label="What we’d build">
            <W as="p"><span className="eyebrow">What we’d build</span></W>
            <W as="h2">{services.length === 1 ? 'One job, done properly' : `${COUNT[services.length] || services.length} jobs off your plate`}<span className="dot" /></W>
            <ol className="dk-plan">
              {services.map((s, i) => (
                <W as="li" key={s.id}><a href={`#s-${s.id}`}><span>{String(i + 1).padStart(2, '0')}</span><b>{s.title}</b><i>{s.body}</i></a></W>
              ))}
            </ol>
          </Part>
        )}

        {services.map((s, i) => <Service key={s.id} s={s} n={i + 1} />)}

        {on('more') && rest.length > 0 && (
          <Part id="more" label="What else we do">
            <W as="p"><span className="eyebrow">When you’re ready for more</span></W>
            <W as="h2">Start with one. Add the rest when it earns it<span className="dot" /></W>
            <ul className="dk-more">{rest.map((s) => <W as="li" key={s.id}><b>{s.title}</b>{s.body}</W>)}</ul>
          </Part>
        )}

        {on('onboarding') && <Onboarding call={call} needs={needs} />}

        {on('worth') && worth && (
          <Part id="worth" label="What it could be worth">
            <W as="p"><span className="eyebrow">From your own figures</span></W>
            <div className="dk-worth">
              <div>
                <W as="h2" className="dk-big">{money(price ? worth.net.year : worth.worth.all)}<small>a year{price ? ', after our fees' : ''}</small></W>
                <ul className="dk-kinds">
                  {worth.worth.cash >= 1 && <W as="li"><b>{money(worth.worth.cash)}</b>you stop spending</W>}
                  {worth.worth.time >= 1 && <W as="li"><b>{whole(worth.hours.week)} hours a week</b>back, worth {money(worth.worth.time)}</W>}
                  {worth.hours.year > 0 && worth.worth.time < 1 && <W as="li"><b>{whole(worth.hours.week)} hours a week</b>back, {worth.hours.covers >= 1 ? 'which is what covers the hire' : `which covers about ${Math.floor(worth.hours.covers * 100)}% of that hire`}</W>}
                  {worth.worth.growth >= 1 && <W as="li"><b>{money(worth.worth.growth)}</b>extra profit</W>}
                </ul>
                <W as="p" className="dk-fine">What we’d expect from the figures you gave us, rounded down. Not a promise.</W>
              </div>
              <W className="dk-glass">
                {price && worth.cost.build > 0
                  ? <Draw><Payback net={worth.net} live={worth.cost.live} /></Draw>
                  : <ul className="dk-lines">{worth.lines.map((l) => <li key={l.id}><span>{l.label}</span><b>{money(l.value)}</b></li>)}</ul>}
                <Link className="rc-link" to={`/crm/calculator/${call.id}`}>Change the figures together</Link>
              </W>
            </div>
          </Part>
        )}

        {on('care') && (
          <Part id="care" label="Looked after every month">
            <W as="p"><span className="eyebrow">After it’s live</span></W>
            <W as="h2">Looked after, every month<span className="dot" /></W>
            {price && (
              <W as="p" className="dk-price">
                {price.build > 0 && <span><b>{money(price.build)}</b> to build, once</span>}
                {price.monthly > 0 && <span><b>{money(price.monthly)}</b> a month to look after it</span>}
              </W>
            )}
            <ul className="dk-tiers">
              {TIERS.map((t) => (
                <W as="li" key={t.name} className={call.tier === t.name ? 'is-on' : ''}>
                  {call.tier === t.name && <em>Suggested for you</em>}
                  <h3>{t.name}</h3><p>{t.for}</p>
                  <p className="dk-f2f">{t.f2f}</p>
                  <ul>{t.items.map((x) => <li key={x}>{x}</li>)}</ul>
                </W>
              ))}
            </ul>
          </Part>
        )}

        {on('proof') && (
          <Part id="proof" label="Who builds it">
            <W as="p"><span className="eyebrow">Who builds it</span></W>
            <W as="h2">Sales tooling, proven in enterprise<span className="dot" /></W>
            <W as="p" className="dk-lede">Alex Cohen, founder. Two years building AI tools for enterprise sales teams at Hewlett Packard Enterprise, where these results come from.</W>
            <ul className="dk-proof">{PROOF.map((p) => <W as="li" key={p.what}><b>{p.big}</b><span>{p.what}</span>{p.short}</W>)}</ul>
          </Part>
        )}

        {on('next') && next.length > 0 && (
          <Part id="next" label="What happens next">
            <W as="p"><span className="eyebrow">What happens next</span></W>
            <W as="h2">If it’s a yes<span className="dot" /></W>
            <ol className="dk-next">{next.map((l, i) => <W as="li" key={l}><span>{i + 1}</span>{l}</W>)}</ol>
            <W as="p" className="dk-lede">Questions before then? hello@nabl.agency</W>
          </Part>
        )}
      </main>

      <nav className="dk-nav" aria-label="Move through the deck">
        <button type="button" onClick={() => nav.go(-1)} disabled={nav.at <= 0} aria-label="Back"><Arrow up /></button>
        <span aria-live="polite">{nav.at + 1}<i> / {nav.of}</i></span>
        <button type="button" onClick={() => nav.go(1)} disabled={nav.at >= nav.of - 1} aria-label="Next"><Arrow /></button>
        <button type="button" onClick={fullScreen} aria-label="Full screen" title="Full screen: hides your tabs while you share">
          <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>
      </nav>
    </div>
  )
}

const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']
const priceOf = (call) => {
  const build = num(call.roi.cost.build), monthly = num(call.roi.cost.monthly)
  return !call.roi.example && (build || monthly) ? { build, monthly } : null
}
const Arrow = ({ up }) => <svg viewBox="0 0 24 24"><path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
function fullScreen() {
  if (document.fullscreenElement) document.exitFullscreen?.()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}

function Service({ s, n }) {
  const points = (s.points || []).filter((p) => p.trim())
  const pin = useRef(null)
  const inside = (
    <>
      <div className="dk-svc__words" data-shield=".85">
        <W as="p"><span className="eyebrow">{String(n).padStart(2, '0')} · {s.label || 'Built for you'}</span></W>
        <W as="h2">{s.title}<span className="dot" /></W>
        {s.body && <W as="p" className="dk-lede">{s.body}</W>}
        {s.off?.length > 0 && (
          <div className="product__off" data-word="">
            <h3 className="product__k w-step">Off your plate</h3>
            <ul>{s.off.map((x, i) => (
              <li key={x} className="w-step" style={{ '--i': i, '--d': `${(0.06 + i * 0.08).toFixed(2)}s` }}><span className="product__x" data-x={x}><span>{x}</span></span></li>
            ))}</ul>
            {s.keep && <p className="product__keep w-step" style={{ '--d': '.4s' }}>{s.keep}</p>}
          </div>
        )}
      </div>
      {s.scene
        ? <div className="dk-scene" data-shield=".8" aria-hidden="true"><ScrollScene scene={s.scene} pin={pin} /></div>
        : points.length > 0 && <W className="dk-glass dk-points"><h3>What it does</h3><ul>{points.map((p) => <li key={p}>{p}</li>)}</ul></W>}
    </>
  )
  if (!s.scene) return <Part id={`s-${s.id}`} label={s.title} className="dk-svc" shield="">{inside}</Part>
  return <Pin id={`s-${s.id}`} innerRef={pin} className="dk-svc" data-stop="" aria-label={s.title}><div className="dk-in">{inside}</div></Pin>
}

/* The longest part. Each step's words hold on the left while its animation
   plays in one place on the right; between steps one fades into the next. */
function Onboarding({ call, needs }) {
  const pins = useMemo(() => STEPS.map(() => createRef()), [])
  return (
    <>
      <Part id="onboarding" label="Onboarding">
        <W as="p"><span className="eyebrow">Onboarding</span></W>
        <W as="h2">From first call to live, in five steps<span className="dot" /></W>
        <W as="p" className="dk-lede">You always know what’s happening, what we need from you, and what you’ll have at the end of it.</W>
        <Draw as="ol" className="dk-line">{STEPS.map((s, i) => <W as="li" key={s.id} style={{ '--i': i }}><b>{s.title}</b>{call.timing[s.id] && <span>{call.timing[s.id]}</span>}</W>)}</Draw>
      </Part>
      <section className="dk-steps" aria-label="The five steps">
        <ol>
          {STEPS.map((s, i) => (
            <Pin as="li" key={s.id} id={`step-${s.id}`} innerRef={pins[i]} data-stop="">
              <W className="dk-step__head"><span>{i + 1}</span><h3>{s.title}</h3>{call.timing[s.id] && <em>{call.timing[s.id]}</em>}</W>
              <W as="dl" data-shield=".85">
                <div><dt>We</dt><dd>{s.we}</dd></div>
                <div><dt>You</dt><dd>{s.you}</dd></div>
                <div className="is-get"><dt>You end up with</dt><dd>{s.get}</dd></div>
              </W>
            </Pin>
          ))}
        </ol>
        <div className="dk-steps__stage" aria-hidden="true"><div className="dk-scene" data-shield=".8">{STEPS.map((s, i) => <ScrollScene key={s.id} scene={s.scene} pin={pins[i]} />)}</div></div>
      </section>
      {needs.length > 0 && (
        <Part id="needs" label="What we need from you">
          <W as="p"><span className="eyebrow">To get going</span></W>
          <W as="h2">All we need from you<span className="dot" /></W>
          <ul className="dk-needs">{needs.map((l) => <W as="li" key={l}>{l}</W>)}</ul>
          <W as="p" className="dk-lede">Your quotes, progress and documents are in one place from day one, in your own client portal.</W>
        </Part>
      )}
    </>
  )
}

/* One slide at a time: the arrows, Page Up and Down, and a presenter's
   clicker (which sends Page Up and Down). Up and Down still scroll.

   Going forward to a slide with an animation glides to where it holds, then
   scrolls on through it at reading pace, so the click plays the animation
   and rests on the finished picture. Another click does not wait for it.
   Going back is one quick glide. A wheel or a finger always takes over. */
const APPROACH = 900, PLAY = 3800, HOP = 900
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
/* a to b in T ms, starting at speed u and ending at speed v (px a ms) */
const curve = (a, b, u, v, T) => (t) => {
  const x = Math.min(1, t / T), x2 = x * x, x3 = x2 * x
  return (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * T * u + (3 * x2 - 2 * x3) * b + (x3 - x2) * T * v
}
function useSteps(root, reduced, shape) {
  const [at, setAt] = useState(0)
  const [of, setOf] = useState(1)
  const gliding = useRef(null)      // { i, raf }: on the way to slide i
  const rested = useRef(-1)         // the slide it stopped on, until somebody scrolls
  const stops = useCallback(() => [...root.current.querySelectorAll('[data-stop]')], [root])
  /* where a slide rests: held ones near the end of their scroll, others in
     the middle of the window, or from the top if they are taller than it */
  const restOf = (el) => {
    const hold = holdOf(el)
    const b = el.getBoundingClientRect(), free = window.innerHeight - b.height
    const y = hold ? hold.rest : b.top + window.scrollY - (free > 0 ? free / 2 : 0)
    return Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, y))
  }
  const jump = (y) => window.scrollTo({ top: y, behavior: 'instant' })
  const halt = useCallback(() => { if (gliding.current) cancelAnimationFrame(gliding.current.raf); gliding.current = null }, [])

  useEffect(() => {
    let tick = 0
    const read = () => {
      tick = 0
      const all = stops(), mid = window.innerHeight / 2
      let best = 0
      all.forEach((el, i) => { if (el.getBoundingClientRect().top <= mid) best = i })
      if (!gliding.current) setAt(best)
      setOf(all.length)
    }
    const on = () => { if (!tick) tick = requestAnimationFrame(read) }
    /* going full screen changes every height: stay on the slide being shown */
    const resize = () => {
      const el = !gliding.current && stops()[rested.current]
      if (el) jump(restOf(el))
      on()
    }
    const mine = () => { halt(); rested.current = -1; on() }
    const scrollKey = (e) => { if (['ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(e.key)) mine() }
    read()
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', resize)
    window.addEventListener('wheel', mine, { passive: true }); window.addEventListener('touchmove', mine, { passive: true })
    window.addEventListener('keydown', scrollKey)
    return () => {
      cancelAnimationFrame(tick); halt()
      window.removeEventListener('scroll', on); window.removeEventListener('resize', resize)
      window.removeEventListener('wheel', mine); window.removeEventListener('touchmove', mine)
      window.removeEventListener('keydown', scrollKey)
    }
  }, [stops, shape, halt])

  const go = useCallback((by) => {
    const all = stops(), ys = all.map(restOf), y0 = window.scrollY
    let i = gliding.current ? gliding.current.i + by : by > 0 ? ys.findIndex((y) => y > y0 + 8) : ys.findLastIndex((y) => y < y0 - 8)
    if (!gliding.current && i < 0) i = by > 0 ? all.length - 1 : 0
    i = Math.max(0, Math.min(all.length - 1, i))
    halt()
    setAt(i); rested.current = i
    const y1 = ys[i], hold = holdOf(all[i])
    if (reduced || Math.abs(y1 - y0) < 2) { jump(y1); return }

    let path, T
    if (hold && y1 > y0) {
      const from = Math.max(y0, hold.start), play = Math.max(700, PLAY * (y1 - from) / (y1 - hold.start))
      const pace = (y1 - from) / play * 1.15, lead = y0 < hold.start ? APPROACH : 0
      const come = curve(y0, from, 0, pace, APPROACH), through = curve(from, y1, lead ? pace : 0, 0, play)
      T = lead + play
      path = (t) => (t < lead ? come(t) : through(t - lead))
    } else { T = HOP; path = (t) => y0 + (y1 - y0) * inOut(Math.min(1, t / HOP)) }

    const t0 = performance.now(), g = { i, raf: 0 }
    const step = (now) => {
      const t = Math.max(0, now - t0)
      jump(t >= T ? y1 : path(t))
      if (t < T) g.raf = requestAnimationFrame(step)
      else gliding.current = null
    }
    gliding.current = g
    g.raf = requestAnimationFrame(step)
  }, [stops, reduced, halt])
  useEffect(() => {
    const key = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, svg[tabindex]')) return
      const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]
      if (by) { e.preventDefault(); go(by) } else if (e.key === 'f' || e.key === 'F') fullScreen()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [go])
  return { at, of, go }
}
