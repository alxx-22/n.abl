import { useEffect, useRef } from 'react'
import { Reveal, useReducedMotion } from '../ui/index.jsx'
import Count from '../ui/Count.jsx'
import { watchWords } from '../products/words.js'

/* ============================================================
   THE FOUNDER RIBBON: who builds it, and what has already been built

   Its own band, straight after the products and before How we work
   (2026-12, Alex's call). A visitor asks "what do I get?" first, so the
   hero and the products come first; "who would build it, and can they?"
   comes next, before the five steps of how it gets built. It was earlier
   after the cases, just before the price, and briefly straight after the
   hero, which put who we are ahead of what we do.

   Every figure here is Alex's own and none is n.abl client work (brand
   voice-and-tone.md, section 8: we never invent results; these are real,
   and attributed to where they happened).

   Written for a prospect, not for HPE (2026-12, Alex's call): no internal
   names (no tool or programme names, no award titles, no region codes), and
   HPE named only as the source the figures can be checked against: in the
   bio, and once over the proof.

   No pronouns in the copy: it uses the name instead.

   Wording as Alex set it in 2026-12: "mathematics graduate", no university
   named, and two years' experience building AI tools for enterprise sales.

   The heading is a real h2, and #about stays the anchor the footer links to.
   ============================================================ */
const LINKEDIN = 'https://www.linkedin.com/in/alexander-alton-cohen-688018304'

/* the proof: the figure, what it counts, and what moved it. `short` is
   what a phone shows, so the ribbon stays about a screen tall there. */
export const PROOF = [
  { big: '$11.8m', what: 'New revenue', line: 'Driven by an agentic AI CRM.', short: 'Driven by an agentic AI CRM.' },
  { big: '+60%', what: 'Portfolio revenue growth', line: 'Year on year, on the most valuable services in the portfolio, driven by AI-managed sales incentives and coaching.', short: 'Year on year, on the most valuable services.' },
  { big: '560 hrs', what: 'Saved for the team', line: 'Combined, across a sales team of 90 people, by the reporting automation and AI assistant Alex built.', short: 'Combined, across a sales team of 90 people.' },
  { big: '2 yrs', what: 'Enterprise experience', line: 'Building AI solutions for sales teams in enterprise businesses.', short: 'Building AI solutions for enterprise sales teams.' },
]

export default function About() {
  const proof = useRef(null)
  const reduced = useReducedMotion()
  useEffect(() => watchWords(proof.current, reduced), [reduced])
  return (
    <section id="about" className="ribbon" aria-labelledby="about-title">
      <div className="shell ribbon__inner">
        <div className="ribbon__who">
          <Reveal>
            <span className="eyebrow">Who builds it</span>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 id="about-title" className="ribbon__title">
              Sales tooling, proven in enterprise<span className="dot" />
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="ribbon__body prose">
              <p>
                n.abl is founded by Alex Cohen, a mathematics graduate with two years&rsquo;
                experience building AI tools for enterprise sales teams at Hewlett Packard
                Enterprise, one of the world&rsquo;s leading AI, cloud and networking companies,
                where Alex&rsquo;s work has won two innovation awards.
              </p>
              <p>
                Alex is now building out that agentic AI CRM for sellers across the UK, Ireland,
                the Middle East and Africa, ahead of a proposed global rollout. Your business gets the
                same, at start-up speed.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.16}>
            <div className="ribbon__id">
              <span className="ribbon__mono" aria-hidden="true">AC</span>
              <div className="ribbon__idtext">
                <p className="ribbon__name">Alex Cohen</p>
                <p className="ribbon__role">Founder, n.abl</p>
              </div>
              <a className="ribbon__link" href={LINKEDIN} target="_blank" rel="noopener noreferrer">
                LinkedIn <span aria-hidden="true">&#8599;</span>
              </a>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div className="ribbon__proof">
            <p className="ribbon__proofhead">Proof, from enterprise sales at HPE</p>
            <ul className="ribbon__grid" ref={proof}>
              {PROOF.map((p, i) => (
                <li key={p.what} className="ribbon__item" data-word="figure" style={{ '--at': `${(i * 0.14).toFixed(2)}s` }}>
                  <span className="ribbon__big"><Count>{p.big}</Count></span>
                  <span className="ribbon__what">{p.what}</span>
                  <span className="ribbon__line">{p.line}</span>
                  <span className="ribbon__short">{p.short}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
