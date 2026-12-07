import { useEffect } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useReducedMotion } from './ui/index.jsx'

/* ============================================================
   SMOOTH SCROLLING ON THE PUBLIC PAGES (2026-12)

   A mouse wheel moves the page in steps of about 100px, and everything
   tied to the scroll here (the lit ground, the hero's drift, the product
   animations, the journey rail) stepped with it: the page read as jittery.
   Lenis turns the steps into one eased movement. It still drives the
   page's own scroll position, so position: sticky, scrollY and every
   scroll listener keep working, and the scrollbar, keyboard and find in
   page are untouched.

   Only for a mouse or trackpad. A phone or tablet already scrolls
   smoothly, with its own momentum, and taking that over feels wrong.
   Not with reduced motion. Not in the client portal, team space or CRM,
   which are tools, not a story to scroll through.

   Anything that scrolls on its own inside the page (the assistant's
   messages, a long modal) keeps its own wheel: allowNestedScroll lets a
   scrollable box under the pointer take the wheel first.
   ============================================================ */
export function useSmoothScroll() {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) return
    if (!window.matchMedia('(pointer: fine)').matches) return
    const lenis = new Lenis({
      lerp: 0.12,             // a touch quicker than the default 0.1: smooth, not floaty
      smoothWheel: true,
      syncTouch: false,       // a touch screen on a laptop scrolls natively
      anchors: true,          // in-page links (#pricing, #contact) glide there too
      autoRaf: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
    })
    /* A modal or the phone menu locks the page with an inline
       overflow: hidden on <body> or <html>. The browser then ignores the
       wheel, but Lenis scrolls in code and would carry on underneath, so
       it pauses while either is locked. */
    const root = document.documentElement
    const sync = () => {
      const locked = document.body.style.overflow === 'hidden' || root.style.overflow === 'hidden'
      if (locked) lenis.stop(); else lenis.start()
    }
    const mo = new MutationObserver(sync)
    mo.observe(document.body, { attributes: true, attributeFilter: ['style'] })
    mo.observe(root, { attributes: true, attributeFilter: ['style'] })
    sync()
    return () => { mo.disconnect(); lenis.destroy() }
  }, [reduced])
}
