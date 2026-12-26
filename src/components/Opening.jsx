import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './ui/index.jsx'
import { LEAF } from './ui/leaf.js'

/* ============================================================
   THE OPENING (2026-12)

   Three beats, about two seconds in all:

     1. the logo   the amber dot, three leaves turning out of it, folding
                   into the one leaf of the logo, which then moves to its
                   place in the nav
     2. the light  the ground's glows bloom out from where the dot was
                   (ground/engine.js, `opening`)
     3. the page   the nav, then the headline and the rest, one after another

   The moves are CSS (home.css, THE OPENING), so they also run on the
   prerendered page before the script arrives. All this file does is decide
   whether to play it, measure where the logo has to land, and stop.

   There is no cover over the page: each part holds itself back until its
   turn, so nothing can be left hidden behind a curtain that failed to lift.
   ============================================================ */

/* When the light starts, in seconds. The rest of the timing is in home.css. */
export const LIGHT_AT = 0.85
const LOGO_DONE = 1560
const ALL_DONE = 2900

let played = false

// the prerender has no layout to measure, and React warns if asked to
const useMeasured = typeof window === 'undefined' ? useEffect : useLayoutEffect

/* The prerendered page starts its opening before the script arrives, and
   then React replaces it with its own. This is how far it had got, in ms, so
   the new one carries on from there instead of starting again. */
function alreadyShown() {
  const paint = performance.getEntriesByName?.('first-contentful-paint')[0]
  return paint ? Math.max(0, performance.now() - paint.startTime) : 0
}

/* Once per visit, at the top of the page, with motion on. A link to a section
   goes straight to it. */
function shouldOpen() {
  if (typeof window === 'undefined') return true
  if (played || prefersReducedMotion() || window.location.hash || window.scrollY > 10) return false
  return alreadyShown() < ALL_DONE
}

export function useOpening(reduced) {
  const [opening, setOpening] = useState(shouldOpen)
  const [shown] = useState(() => (typeof window === 'undefined' || played ? 0 : alreadyShown()))
  const finish = useCallback(() => setOpening(false), [])
  useMeasured(() => {
    if (played || !shown || !document.getAnimations) return
    for (const a of document.getAnimations()) {
      if (/^(opening|hero-in)/.test(a.animationName || '')) a.currentTime = (a.currentTime || 0) + shown
    }
  }, [shown])
  useEffect(() => {
    played = true
    if (!opening) return
    if (reduced) { finish(); return }
    const t = setTimeout(finish, Math.max(0, ALL_DONE - shown))
    // Somebody who scrolls has seen enough: show them everything.
    const onScroll = () => { if (window.scrollY > 10) finish() }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { clearTimeout(t); window.removeEventListener('scroll', onScroll) }
  }, [opening, reduced, shown, finish])
  return { opening, shown }
}

export default function Opening({ shown = 0 }) {
  const ref = useRef(null)
  const [gone, setGone] = useState(shown >= LOGO_DONE)

  /* Where the leaf in the nav is, so this one can land exactly on it. */
  useMeasured(() => {
    const el = ref.current
    const target = document.querySelector('.nav .nabl-logo__leaf')
    if (!el || !target) return
    const to = target.getBoundingClientRect()
    const from = el.getBoundingClientRect()
    // the art is the leaf and dot's own box, 84 units of the 100 drawn
    const k = to.width / (parseFloat(getComputedStyle(el.querySelector('.opening__art')).width) * 0.84)
    el.style.setProperty('--to-x', `${to.left + to.width / 2 - (from.left + from.width / 2)}px`)
    el.style.setProperty('--to-y', `${to.top + to.height / 2 - (from.top + from.height / 2)}px`)
    el.style.setProperty('--to-k', k)
    el.style.setProperty('--to-o', 1)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setGone(true), Math.max(0, LOGO_DONE - shown))
    return () => clearTimeout(t)
  }, [shown])

  if (gone) return null
  return (
    <div className="opening" ref={ref} aria-hidden="true">
      <svg className="opening__art" viewBox="0 0 100 100" width="1" height="1">
        <path className="opening__leaf opening__leaf--r" d={LEAF} />
        <path className="opening__leaf opening__leaf--l" d={LEAF} />
        <path className="opening__leaf" d={LEAF} />
        <rect className="opening__dot" x="58" y="58" width="34" height="34" />
        <rect className="opening__over" x="58" y="58" width="18" height="18" />
      </svg>
    </div>
  )
}
