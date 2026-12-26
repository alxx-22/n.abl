/* ============================================================
   A FIGURE THAT COUNTS UP — the product figures and the founder's proof

   Each digit is a short strip of numbers that runs up and stops on the
   right one, the later digits a little longer, like a counter. Anything
   that is not a digit ($, m, "in") rolls in once. A light then passes
   through the whole figure. It plays when a parent gets .in and runs on
   out of the top on .out-up (products/words.js); the look and the timing
   are in styles/count.css.

   A screen reader and a search engine get the plain text.
   ============================================================ */
import '../../styles/count.css'

const strip = (c, i) => {
  if (!/\d/.test(c)) return [c === ' ' ? '\u00a0' : c]
  const n = 7 + i * 2
  return Array.from({ length: n }, (_, k) => String((Number(c) + 10 * n - (n - 1 - k)) % 10))
}

export default function Count({ children }) {
  return (
    <span className="count">
      <span className="sr-only">{children}</span>
      <span className="count__row" aria-hidden="true">
        {[...children].map((c, i) => {
          const s = strip(c, i)
          return <i key={i} data-c={c === ' ' ? '\u00a0' : c} style={{ '--c': i, '--n': s.length }}><b data-s={`\n${s.join('\n')}`} /></i>
        })}
      </span>
      <span className="count__light" aria-hidden="true" data-c={children} />
    </span>
  )
}
