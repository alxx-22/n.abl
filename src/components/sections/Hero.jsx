import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/index.jsx'
import { track } from '../../lib/analytics.js'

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
        {/* The descriptor is the eyebrow, not the headline. It names the
            category, so a visitor knows what kind of business this is in the
            first second. The headline is the whole offer in four words, a
            turn on "close": the reps close deals, the AI handles the tabs of
            admin, CRM and reports around them (2026-12). "tabs" is struck through
            with an orange line that draws across once the headline is up: the
            thing that goes. The paragraph says
            what we do and where, and nothing else. The brand line, "AI,
            built into your business", stays in the footer and on the social
            card. */}
        <span className="eyebrow hero__eyebrow">AI for B2B start-up sales teams</span>
        <h1 className="hero__title">
          Close <span className="hero__em">deals</span>, not <span className="hero__x" data-x="tabs"><span>tabs</span></span><span className="dot" />
        </h1>
        <p className="hero__sub">
          We build AI into your sales team. It takes on the admin, the follow-ups and the
          reporting, so your people spend their day selling.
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
