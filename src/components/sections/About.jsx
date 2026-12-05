import { Reveal } from '../ui/index.jsx'

/* ============================================================
   10 — ABOUT: who you'll work with

   Who is behind n.abl, said plainly, because a start-up handing its sales
   team's tools to an outside firm wants to know who builds them. Every
   line is checkable: the name and role are the ones on Alex's email
   signature (public/email-signature), the software named is in this
   repository (the voice receptionist and booking platform in
   demo-products, n.abl's own CRM and client portal, this site), and where
   n.abl is based is business/README.md. No years, no client names and no
   results that are not written down and agreed (business/17-proof-and-
   case-studies).

   It keeps what this band said before (2026-12): built around the
   business, no lock-in, a person in the loop, and an honest no when AI
   is the wrong answer.

   The heading is a real h2: the section had no heading once, which left a
   hole in the document outline and an unnamed landmark.
   ============================================================ */
const LINKEDIN = 'https://www.linkedin.com/in/alexander-alton-cohen-688018304'

export default function About() {
  return (
    <section id="about" className="section section--alt" aria-labelledby="about-title">
      <div className="shell about">
        <div className="about__lead">
          <Reveal>
            <span className="eyebrow">Who you&rsquo;ll work with</span>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 id="about-title" className="about__quote">
              Built by the people you speak to<span className="dot" />
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="about__body prose">
              <p>
                n.abl was founded by Alex Cohen, a developer who builds the software n.abl runs on:
                the voice receptionist and the booking platform behind it, n.abl&rsquo;s own CRM
                and client portal, and this site. So the people who hear how your team sells are
                the people who build for it, and who look after it afterwards.
              </p>
              <p>
                No reseller agreements and no lock-in to one platform. We use whichever models and
                tools fit the job, and what we build connects to the systems your team already pays
                for: your CRM, your calendar, your inbox, your phone line. A person stays in the
                loop wherever a mistake would matter. And if AI isn&rsquo;t the right answer,
                we&rsquo;ll say so.
              </p>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.16}>
          <aside className="about__card edge" aria-label="About Alex Cohen">
            <div className="about__who">
              <span className="about__mono" aria-hidden="true">AC</span>
              <div>
                <p className="about__name">Alex Cohen</p>
                <p className="about__role">Founder, n.abl</p>
              </div>
            </div>
            <dl className="about__facts">
              <div>
                <dt>By day</dt>
                <dd>UKIMEA Innovations &amp; Programs Lead Developer at Hewlett Packard Enterprise</dd>
              </div>
              <div>
                <dt>Builds</dt>
                <dd>The voice receptionist and booking platform, n.abl&rsquo;s CRM and client portal, and this site</dd>
              </div>
              <div>
                <dt>Based</dt>
                <dd>Nottingham, Warwickshire and Bristol, working with teams beyond them</dd>
              </div>
            </dl>
            <a className="about__link" href={LINKEDIN} target="_blank" rel="noopener noreferrer">
              Alex on LinkedIn <span aria-hidden="true">&#8599;</span>
            </a>
          </aside>
        </Reveal>
      </div>
    </section>
  )
}
