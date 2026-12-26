import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo, useReducedMotion } from '../ui/index.jsx'
import LitGround from '../LitGround.jsx'
import Scene from '../scenes/Scene.jsx'
import { listen, map, buildIt, launch, improve } from '../film/cards.js'
import { watchWords } from '../products/words.js'
import { TIERS } from '../sections/Pricing.jsx'
import { PROOF } from '../sections/About.jsx'
import { money, num, whole } from '../../lib/roi.js'
import { picked, worthOf } from '../../lib/salesCalls.js'
import { PUBLIC, SERVICES } from './services.js'
import { Payback } from './Calculator.jsx'

/* ============================================================
   THE DECK — one prospect's, scrolled through on a shared screen.

   Made from the call prepared in the CRM (lib/salesCalls.js): their name,
   what they told us, the services picked for them, then how we'd get it
   live, which is the longest part because it is the part they ask about.

   Scrolls like a page and steps like a deck: the arrows, Page Up and Page
   Down or a clicker go a screen at a time. Nothing on it but their call.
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

const SPARK = 'M0 -10C1 -2.5 2.5 -1 10 0C2.5 1 1 2.5 0 10C-1 2.5 -2.5 1 -10 0C-2.5 -1 -1 -2.5 0 -10Z'
const Ai = () => (
  <span className="hero__ai">AI
    <svg className="hero__spark" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <g transform="translate(12 17)"><path d={SPARK} fill="var(--ice-300)" /></g>
      <g transform="translate(24.5 6) scale(.46)"><path d={SPARK} fill="var(--cream-100)" /></g>
    </svg>
  </span>
)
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
          <W as="h1"><Ai /> built around {call.company || 'how you work'}<span className="dot" /></W>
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
                  ? <Payback net={worth.net} live={worth.cost.live} />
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
  return (
    <Part id={`s-${s.id}`} label={s.title} className="dk-svc" shield="">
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
        ? <div className="dk-scene" aria-hidden="true"><Scene scene={s.scene} className="dk-scene__in" /></div>
        : points.length > 0 && <W className="dk-glass dk-points"><h3>What it does</h3><ul>{points.map((p) => <li key={p}>{p}</li>)}</ul></W>}
    </Part>
  )
}

/* The longest part. The steps scroll by on the left; on the right the step
   being read plays, held in place. */
function Onboarding({ call, needs }) {
  const [step, setStep] = useState(0)
  const list = useRef(null)
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setStep(Number(e.target.dataset.i)) }), { rootMargin: '-48% 0px -48% 0px' })
    list.current.querySelectorAll('[data-i]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <>
      <Part id="onboarding" label="Onboarding">
        <W as="p"><span className="eyebrow">Onboarding</span></W>
        <W as="h2">From first call to live, in five steps<span className="dot" /></W>
        <W as="p" className="dk-lede">You always know what’s happening, what we need from you, and what you’ll have at the end of it.</W>
        <ol className="dk-line">{STEPS.map((s) => <W as="li" key={s.id}><b>{s.title}</b>{call.timing[s.id] && <span>{call.timing[s.id]}</span>}</W>)}</ol>
      </Part>
      <section className="dk-steps" aria-label="The five steps">
        <ol ref={list}>
          {STEPS.map((s, i) => (
            <li key={s.id} id={`step-${s.id}`} data-stop="" data-i={i} className={step === i ? 'is-on' : ''}>
              <W className="dk-step__head"><span>{i + 1}</span><h3>{s.title}</h3>{call.timing[s.id] && <em>{call.timing[s.id]}</em>}</W>
              <W as="dl" data-shield=".85">
                <div><dt>We</dt><dd>{s.we}</dd></div>
                <div><dt>You</dt><dd>{s.you}</dd></div>
                <div className="is-get"><dt>You end up with</dt><dd>{s.get}</dd></div>
              </W>
            </li>
          ))}
        </ol>
        <div className="dk-steps__stage" aria-hidden="true"><div className="dk-scene"><Scene key={step} scene={STEPS[step].scene} className="dk-scene__in" /></div></div>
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

/* One screen at a time: the arrows, Page Up and Down, and a presenter's
   clicker (which sends Page Up and Down). Up and Down still scroll. */
function useSteps(root, reduced, shape) {
  const [at, setAt] = useState(0)
  const [of, setOf] = useState(1)
  const here = useRef(0)
  const stops = useCallback(() => [...root.current.querySelectorAll('[data-stop]')], [root])
  /* a tall stop is centred; one taller than the screen starts at its top */
  const topOf = (el) => {
    const b = el.getBoundingClientRect(), free = window.innerHeight - b.height
    return Math.max(0, b.top + window.scrollY - (free > 0 ? free / 2 : 0))
  }
  useEffect(() => {
    let tick = 0
    const read = () => {
      tick = 0
      const all = stops(), mid = window.innerHeight / 2
      let best = 0
      all.forEach((el, i) => { if (el.getBoundingClientRect().top <= mid) best = i })
      here.current = best; setAt(best); setOf(all.length)
    }
    const on = () => { if (!tick) tick = requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { cancelAnimationFrame(tick); window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [stops, shape])
  const go = useCallback((by) => {
    const all = stops(), to = all[Math.max(0, Math.min(all.length - 1, here.current + by))]
    if (to) window.scrollTo({ top: topOf(to), behavior: reduced ? 'auto' : 'smooth' })
  }, [stops, reduced])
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
