import { useEffect, useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from '../ui/index.jsx'

/* ============================================================
   THE DECK'S ANIMATIONS, TIED TO THE SCROLL (2026-12)

   They used to loop on a clock of their own, so what was on the screen had
   nothing to do with what was being said, and a step's animation started
   again from nothing whenever the next step was reached.

   Now a slide with an animation is held still (Pin) while the page scrolls
   on underneath it, and that scroll is the animation's clock: forward plays
   it, back rewinds it, stopping stops it. It ends a little before the slide
   lets go, so the finished picture is there to talk over. The same rule as
   the website's products (products/stage.js), and the same scenes.

   Narrow windows do not hold: the animation plays as it passes. Reduced
   motion shows the outcome, still.
   ============================================================ */

/* wide enough for the words and the animation side by side (calls.css) */
export const WIDE = '(min-width: 900px)'
/* the scenes fade themselves at the ends of their loop: keep inside that */
const T_IN = 0.45, T_END = 0.55

const seg = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)))
const ss = (x) => x * x * (3 - 2 * x)

/* A slide that holds. The words and picture are in .dk-hold, which sticks;
   what follows it is empty, and is the scroll the animation plays on. A
   slide taller than the window sticks by its foot, so all of it is seen. */
export function Pin({ as: Tag = 'section', className = '', innerRef, children, ...rest }) {
  const own = useRef(null)
  const ref = innerRef || own
  useLayoutEffect(() => {
    const el = ref.current, hold = el.firstElementChild
    const fit = () => el.style.setProperty('--hold', `${hold.offsetHeight}px`)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(hold)
    return () => ro.disconnect()
  }, [ref])
  return <Tag ref={ref} className={`dk-pin ${className}`} data-pin="" {...rest}><div className="dk-hold">{children}</div></Tag>
}

/* where a held slide's scroll starts and ends, in page px; null if it is not held */
export function holdOf(el) {
  if (el.dataset.pin === undefined) return null
  const b = el.getBoundingClientRect(), tall = el.firstElementChild.offsetHeight, room = b.height - tall
  if (room < 2) return null
  const top = b.top + window.scrollY, end = top + b.height - window.innerHeight
  return { start: end - room, rest: end - room * 0.05, end, room }
}

export default function ScrollScene({ scene, pin, className = '' }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const host = ref.current, slide = pin.current, wide = window.matchMedia(WIDE)
    let handle = null, raf = 0, last = 0, at = null, drawn = -1, alive = true

    const draw = (t) => { if (Math.abs(t - drawn) > 0.002) { drawn = t; handle.render(t) } }
    const show = (o) => {
      host.style.visibility = o > 0.002 ? 'visible' : 'hidden'
      host.style.opacity = o.toFixed(3)
      host.style.transform = o < 0.999 ? `scale(${(0.955 + 0.045 * o).toFixed(4)})` : 'none'
    }
    /* how far the page is through this slide, in px since it came up from the foot of the window */
    function frame(now) {
      raf = 0
      if (!alive) return
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      const vh = window.innerHeight, b = slide.getBoundingClientRect(), to = vh - b.top
      const near = to > -vh * 0.6 && b.bottom > -vh * 0.6
      if (!near) { at = null; if (handle) show(0); return }
      if (!handle) { handle = scene.mount(host); drawn = -1 }

      if (reduced) {
        draw(scene.dur * 0.8)
        show(!wide.matches || (b.top <= vh / 2 && b.bottom > vh / 2) ? 1 : 0)
        return
      }
      /* eased, so the steps of a mouse wheel read as one movement */
      at = at == null ? to : at + (to - at) * (1 - Math.exp(-dt * 9))
      if (Math.abs(to - at) < 0.4) at = to

      const room = b.height - slide.firstElementChild.offsetHeight
      let p, seen
      if (wide.matches && room > 2) {
        p = seg(at, vh * 0.72, b.height - room * 0.12)
        seen = ss(seg(at, vh * 0.4, vh * 0.82)) * (1 - ss(seg(at, b.height + vh * 0.12, b.height + vh * 0.5)))
      } else {
        const r = host.getBoundingClientRect(), mid = (r.top + r.height / 2) / vh
        p = seg(mid, 0.85, 0.15)
        seen = p > 0 ? 1 : ss(seg(mid, 1.15, 0.85))
      }
      show(seen)
      if (seen > 0.002) draw(T_IN + (scene.dur - T_END - T_IN) * p)
      if (at !== to) raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    show(0)
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', kick)
    const ro = new ResizeObserver(kick)
    ro.observe(slide)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', kick); window.removeEventListener('resize', kick)
      ro.disconnect()
      handle?.destroy()
      host.style.cssText = ''
    }
  }, [scene, pin, reduced])

  return <div ref={ref} className={`dk-scene__in ${className}`} />
}

/* A line that draws as its slide comes up the window, and undraws going back:
   the five steps, the payback chart. Sets --p, 0 to 1, for calls.css to draw
   by; it is whole by the time the slide rests. */
export function Draw({ as: Tag = 'div', children, ...rest }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const el = ref.current, slide = el.closest('.dk-part')
    if (reduced) { el.style.setProperty('--p', '1'); return }
    let raf = 0, last = 0, at = null
    function frame(now) {
      raf = 0
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), vh = window.innerHeight
      last = now
      const to = seg(vh - slide.getBoundingClientRect().top, vh * 0.35, vh * 0.97)
      at = at == null ? to : at + (to - at) * (1 - Math.exp(-dt * 7))
      if (Math.abs(to - at) < 0.001) at = to
      el.style.setProperty('--p', at.toFixed(4))
      if (at !== to) raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    kick()
    window.addEventListener('scroll', kick, { passive: true }); window.addEventListener('resize', kick)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', kick); window.removeEventListener('resize', kick) }
  }, [reduced])
  return <Tag ref={ref} {...rest}>{children}</Tag>
}
