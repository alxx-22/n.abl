import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/index.jsx'
import { track } from '../../lib/analytics.js'

/* The four-point spark, the shape people read as AI. The same path the
   product scenes draw (scenes/ai.js). Two of them, as it is usually seen: a
   large one and a small one beside it. */
const SPARK = 'M0 -10C1 -2.5 2.5 -1 10 0C2.5 1 1 2.5 0 10C-1 2.5 -2.5 1 -10 0C-2.5 -1 -1 -2.5 0 -10Z'
function Spark() {
  return (
    <svg className="hero__spark" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ai-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ice-300)" />
          <stop offset=".55" stopColor="var(--ai-violet)" />
          <stop offset="1" stopColor="var(--ai-pink)" />
        </linearGradient>
      </defs>
      <g transform="translate(12 17)"><path d={SPARK} fill="url(#ai-light)" /></g>
      <g transform="translate(24.5 6) scale(.46)"><path d={SPARK} fill="var(--ice-300)" /></g>
    </svg>
  )
}

/* ============================================================
   01 — HERO
   ============================================================ */
export default function Hero({ onBook }) {
  const heroRef = useRef(null)
  const reduced = useReducedMotion()

  // Gentle parallax on the hero while it is still on screen. Not on touch
  // screens: there the browser scrolls the page on its own and the script's
  // offset lands a frame behind it, so the words and the glass buttons (which
  // re-blur what is behind them on every move) shook on the first scroll.
  useEffect(() => {
    const touch = window.matchMedia('(hover: none), (pointer: coarse)').matches
    // Put the hero back where the layout says it goes. The drift is only ever
    // applied within the first viewport, so a visitor who turns the preference
    // on further down the page would otherwise find the hero still displaced
    // by a quarter of the scroll distance when they came back to the top.
    if (reduced || touch) {
      if (heroRef.current) heroRef.current.style.transform = ''
      return
    }
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        if (heroRef.current && y < window.innerHeight) {
          heroRef.current.style.transform = `translateY(${y * 0.25}px)`
        }
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [reduced])

  return (
    <section id="hero" className="hero">
      {/* No ground of its own: the lit ground behind the page (LitGround)
          is the hero's light, and it keeps the copy's side dark. */}
      <div className="shell hero__inner" ref={heroRef}>
        {/* The descriptor is the eyebrow, not the headline: it names what this
            is for in the first second. "Sales process", not "sales team": plenty
            of the businesses we want have no sales team, only somebody who
            sells among everything else. The headline (2026-12) is about AI
            itself, the pace of it and what that opens up; the line under it
            says the same thing about the visitor's own business. That line
            is "out of reach", not "impossible": much of this could be built
            a year ago by a firm with the budget, and the site does not claim
            otherwise. The paragraph says what we do, and nothing else.
            The two words it sets against each other, AI and you, are the two
            that carry light: AI as AI is usually drawn, upright letters from
            ice into violet with the spark; you handwritten, in the warm light.
            Each line of the headline is its own block so they can arrive one
            after the other. */}
        <span className="eyebrow hero__eyebrow">AI for your sales process</span>
        <h1 className="hero__title">
          <span className="hero__line"><span className="hero__ai">AI<Spark /></span> keeps changing.</span>{' '}
          <span className="hero__line">So can <span className="hero__em">you</span><span className="dot" /></span>
        </h1>
        <p className="hero__tag">Last year, this was out of reach.</p>
        <p className="hero__sub">
          We build AI into your sales process. It takes on the admin, the follow-ups and
          the reporting, so whoever does the selling can get on with it.
        </p>
        <div className="hero__cta">
          {/* The label sits in its own span so it can be trimmed to its
              capitals and centred in the pill in every browser (.lbl). */}
          <button className="btn btn--primary" onClick={onBook}>
            <span className="ring" aria-hidden="true"><i /></span>
            <span className="lbl">Book a free discovery call</span>
          </button>
          <a className="btn btn--ghost" href="#see-it-work" onClick={() => track('cta_secondary')}><span className="lbl">See it work</span></a>
        </div>
        <p className="hero__note">Fixed price to build. Looked after every month.</p>
      </div>
      <a href="#see-it-work" className="hero__scroll" aria-label="Scroll to content">
        <span className="hero__scroll-word" aria-hidden="true">Scroll</span>
        <i aria-hidden="true" />
      </a>
    </section>
  )
}
