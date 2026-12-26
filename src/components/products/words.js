/* ============================================================
   THE WORDS ARRIVE AND LEAVE

   Each chunk of a product's words (its name, its line, its figure, the
   list) comes in as it rises into the reading part of the screen and goes
   as it leaves it, in whichever direction the page is moving. The chunk
   goes before it reaches the nav, so the leaving is seen and not cut off.

   This only says which state a chunk is in: .in, .out-up (left by the top)
   or .out-down (not reached yet, or left by the bottom). What each state
   looks like, and the order of the pieces inside the figure, is in
   styles/products.css. The page-wide Reveal (ui/index.jsx) stays as it is:
   it lets go only once a block is off the screen, which suits a card but
   means an exit nobody sees.
   ============================================================ */
const TOP = 0.13, BOTTOM = 0.1

export function watchWords(root, reduced) {
  const els = [...root.querySelectorAll('[data-word]')]
  const set = (el, state) => {
    el.classList.toggle('in', state === 'in')
    el.classList.toggle('out-up', state === 'out-up')
    el.classList.toggle('out-down', state === 'out-down')
  }
  if (reduced) { els.forEach((el) => set(el, 'in')); return () => {} }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) set(e.target, 'in')
      else set(e.target, e.boundingClientRect.top < window.innerHeight / 2 ? 'out-up' : 'out-down')
    }
  }, { rootMargin: `-${TOP * 100}% 0px -${BOTTOM * 100}% 0px` })
  els.forEach((el) => io.observe(el))
  return () => io.disconnect()
}
