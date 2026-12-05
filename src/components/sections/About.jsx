import { Reveal } from '../ui/index.jsx'

/* ============================================================
   THE FOUNDER RIBBON: who builds it, and what he has already built

   Its own band, between the cases and the price (2026-12). A visitor asks
   "what do I get?" first, so the hero and the products come first; "can
   they deliver?" comes as they weigh it up, so the proof sits where that
   question arrives: straight after the cases, which are illustrative, and
   just before the price. It is real evidence at the point of decision. It
   was briefly straight after the hero, which put who we are ahead of what
   we do.

   Every figure here is Alex's own, from his CV and LinkedIn, and none is
   n.abl client work (brand voice-and-tone.md, section 8: we never invent
   results; these are real, and attributed to where they happened). The
   Attach Wizard figure is the current one he gave in 2026-12: USD 11.8m.
   Nothing here names n.abl's own internal tools: a prospect cares what
   was built for a sales team, not what we run on. HPE is named twice
   only, by Alex's choice: where he works, and the Attach Wizard result.

   Wording as Alex set it in 2026-12: "mathematics graduate", no university
   named, and two years' experience building AI tools for enterprise sales.

   The heading is a real h2, and #about stays the anchor the footer links to.
   ============================================================ */
const LINKEDIN = 'https://www.linkedin.com/in/alexander-alton-cohen-688018304'

/* the proof: what was built, the figure it moved, where. `short` is what a
   phone shows, so the ribbon stays about a screen tall there. */
const PROOF = [
  { big: '$11.8m', what: 'Attach Wizard', line: 'Additional services revenue at HPE from a sales tool he built on his own initiative. It found upgrade deals the reps could not see, and now runs as its own platform, with agents that bring the next deal to the seller.', short: 'Services revenue at HPE from a sales tool he built. Now its own agentic platform.' },
  { big: '+60%', what: 'The 1% Club', line: 'Year-on-year growth in priority services upsell from the incentive programme he created and ran for the sales team.', short: 'Priority services upsell, year on year, from his incentive programme.' },
  { big: '256 hrs', what: 'In one quarter', line: 'Saved for sellers by automated reporting and an AI assistant that answers performance questions and logs meetings in plain English.', short: 'Saved for sellers by his reporting automation and AI assistant.' },
  { big: '3', what: 'Awards', line: 'Intern Innovation Award, Q1 CSLV Innovation Award and Power BI Guru Award.', short: 'For innovation and analytics.' },
]

export default function About() {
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
                Enterprise, one of the world&rsquo;s leading AI, cloud and networking companies.
              </p>
              <p>
                Right now he is building an agentic account insight and management platform for
                sellers across the UK, Ireland, Middle East and Africa, piloting ahead of a proposed
                global rollout. The same thinking goes into what we build for your team, at
                start-up speed.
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
            <p className="ribbon__proofhead">Proof, from enterprise sales</p>
            <ul className="ribbon__grid">
              {PROOF.map((p) => (
                <li key={p.what} className="ribbon__item">
                  <span className="ribbon__big">{p.big}</span>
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
