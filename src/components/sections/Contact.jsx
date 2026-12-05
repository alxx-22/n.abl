import { Reveal } from '../ui/index.jsx'
import { track } from '../../lib/analytics.js'

/* ============================================================
   11 — FINAL CTA

   The ask is an invitation to talk, not a test the problem has to
   pass. The old sub offered to tell the visitor when their problem
   "isn't worth it" — honest, and the wrong note to end on, because
   it puts us in judgement of a problem we have not heard yet. The
   arithmetic that produces that answer still happens; it belongs in
   Recommend, after listening, with the working shown.

   The four-hour response claim is gone. Nothing measured it, and an
   unmeasured promise on a page selling reliability is a bad trade.
   ============================================================ */
export default function Contact({ onBook }) {
  return (
    <section id="contact" className="section contact">
      <div className="shell contact__inner">
        <Reveal>
          <h2 className="contact__title">
            Tell us where the time goes<span className="dot" />
          </h2>
        </Reveal>
        <Reveal delay={0.08}>
          <p className="contact__sub">
            A free 30-minute conversation about your calls, your pipeline and the admin
            around them, and whether AI can take some of it off your team&rsquo;s hands.
          </p>
        </Reveal>
        <Reveal delay={0.16}>
          <button className="btn btn--primary contact__btn" onClick={onBook}>
            <span className="ring" aria-hidden="true"><i /></span>
            <span className="lbl">Book a discovery call</span>
          </button>
        </Reveal>
        <Reveal delay={0.22}>
          <a className="contact__email" href="mailto:hello@nabl.agency" onClick={() => track('cta_email')}>hello@nabl.agency</a>
        </Reveal>
      </div>
    </section>
  )
}
