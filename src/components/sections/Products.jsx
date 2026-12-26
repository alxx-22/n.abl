import { useEffect, useRef, useState } from 'react'
import { Reveal, useReducedMotion } from '../ui/index.jsx'
import { Chapter } from '../Journey.jsx'
import { PRODUCTS } from '../products/data.js'
import { createProductStage } from '../products/stage.js'
import { watchWords } from '../products/words.js'
import { ProductIcon, KeepIcon } from '../products/icons.jsx'

/* ============================================================
   02 — WHAT IT CAN DO: one chapter per product

   The words of each product on one side; on the other, the product doing
   its job (a scene from film/cards.js), playing as its words are read.
   Between products the animation folds into the amber square, which
   carries the light down to the next product and blooms into it. The
   stage and its timing are in products/stage.js, the copy in
   products/data.js.

   This took the place of two sections: the See it work film, one long
   animation that had to be scrolled through before anything else, and
   the grid of cards that named the same products again below it. Links
   to #see-it-work still land here.
   ============================================================ */
/* Phones get the narrow layout: each animation in the page, among its words. */
const NARROW = '(max-width: 980px)'

/* The figure, a character at a time, so it rolls in and out like a counter.
   CSS draws the characters from data-c; the real text is the hidden copy, so
   it is read out, found and copied once and whole. */
function Figure({ children }) {
  return (
    <span className="product__num">
      <span className="sr-only">{children}</span>
      <span className="roll" aria-hidden="true">
        {[...children].map((c, i) => <i key={i} data-c={c === ' ' ? '\u00a0' : c} style={{ '--c': i }} />)}
      </span>
    </span>
  )
}

export default function Products() {
  const track = useRef(null)
  const stage = useRef(null)
  const ctl = useRef(null)
  const reduced = useReducedMotion()
  const [narrow, setNarrow] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(NARROW)
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    // the stage measures the words it sits beside, so the fonts come first
    let alive = true
    document.fonts.ready.then(() => {
      if (!alive || !track.current || !stage.current) return
      ctl.current = createProductStage({ track: track.current, stage: stage.current, items: PRODUCTS, reduced, narrow })
    })
    return () => { alive = false; if (ctl.current) ctl.current.destroy(); ctl.current = null }
    // rebuilt when the layout changes; a change of motion preference is passed in live, below
  }, [narrow])
  useEffect(() => { if (ctl.current) ctl.current.setReduced(reduced) }, [reduced])
  useEffect(() => watchWords(track.current, reduced), [reduced])

  return (
    <section id="what-we-do" className="section products" aria-labelledby="products-title">
      <span id="see-it-work" className="products__anchor" aria-hidden="true" />
      <div className="shell products__head">
        <Chapter index={1}>What it can do</Chapter>
        <Reveal delay={0.06}>
          <h2 id="products-title" className="section__title">What we build, sales first<span className="dot" /></h2>
        </Reveal>
        <Reveal delay={0.12}>
          <p className="section__sub prose">
            Sales first, then hospitality. Start with any one.
          </p>
        </Reveal>
      </div>

      <div className="products__track" ref={track}>
        {/* The animations are pictures of what the words beside them say,
            so they are hidden from a screen reader; the words are the content. */}
        <div className="products__stage" ref={stage} aria-hidden="true">
          {PRODUCTS.map((p) => (
            <div key={p.n} className={`pv pv--${p.side}`}>
              <div className="pv__tilt"><div className="pv__host" /></div>
            </div>
          ))}
          <svg className="pv__trail" width="100%" height="100%" preserveAspectRatio="none">
            <defs>
              <linearGradient id="pv-trail" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="#FF5A36" />
                <stop offset="0.45" stopColor="#E9AC57" />
                <stop offset="0.75" stopColor="#EFE2C6" />
                <stop offset="1" stopColor="#3AA8FF" />
              </linearGradient>
            </defs>
            <path d="" fill="none" stroke="url(#pv-trail)" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <i className="pv__seed" />
          <div className="pv__count">{PRODUCTS.map((p) => <i key={p.n} />)}</div>
        </div>

        <div className="products__list">
          {PRODUCTS.map((p) => (
            <article key={p.n} id={`product-${p.id}`} className={`product product--${p.side}`} aria-labelledby={`product-${p.id}-title`}>
              <div className="shell product__shell">
                {/* the phone's animation: shown between the line and the figure (products.css) */}
                <div className="product__visual" aria-hidden="true">
                  <div className="pv__tilt"><div className="pv__host" /></div>
                </div>
                {/* One pass, top to bottom (2026-12): what it is, what the
                    problem costs, what comes off your plate. Each data-word
                    chunk comes in and goes as it is read (products/words.js). */}
                <div className="product__text">
                  <div className="product__intro" data-shield=".85">
                    <div className="product__eyebrow w-rise" data-word="">
                      <ProductIcon name={p.id} />
                      <span className="eyebrow">{p.n} · {p.label}</span>
                    </div>
                    <h3 id={`product-${p.id}-title`} className="product__title w-rise" data-word="">{p.title}<span className="dot" /></h3>
                    <p className="product__body w-rise" data-word="">{p.body}</p>
                  </div>

                  <div className="product__more" data-shield=".85">
                    {/* a published figure, in time or money, with its source (products/data.js) */}
                    <div className="product__stat" data-word="">
                      <p className="product__figure">
                        <Figure>{p.stat.num}</Figure>
                        {p.stat.unit && <span className="product__unit w-step" style={{ '--d': '.32s' }}>{p.stat.unit}</span>}
                      </p>
                      <p className="product__line w-step" style={{ '--d': '.42s' }}>{p.stat.line}</p>
                      {p.stat.src && (p.stat.more
                        ? <details className="product__src w-step" style={{ '--d': '.54s' }}><summary>{p.stat.src}</summary><span>{p.stat.more}</span></details>
                        : <p className="product__src w-step" style={{ '--d': '.54s' }}>{p.stat.src}</p>)}
                    </div>

                    {/* what goes, struck through; the lines draw across as
                        the list comes into view */}
                    <div className="product__off" data-word="">
                      <h4 className="product__k w-step">Off your plate</h4>
                      <ul>
                        {p.off.map((x, i) => (
                          <li key={x} className="w-step" style={{ '--i': i, '--d': `${(0.06 + i * 0.08).toFixed(2)}s` }}><span className="product__x" data-x={x}><span>{x}</span></span></li>
                        ))}
                      </ul>
                      {p.keep && <p className="product__keep w-step" style={{ '--d': '.4s' }}><KeepIcon />{p.keep}</p>}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
