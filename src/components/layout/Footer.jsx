import { Link } from 'react-router-dom'
import { Logo } from '../ui/index.jsx'
import { SectionLink } from './Nav.jsx'

/* Two deliberately unlabelled routes into the team portal (/crm) survive
   from the old site, where they led to /team:
   1. the full stop inside "© 2026 n.abl." — styled to read as punctuation
   2. a 6px accent square pinned to the footer's bottom-right corner
   Both are intentional. Do not label, and keep the square out of the
   tab order so it never surfaces to a keyboard visitor. */
export default function Footer({ home = true }) {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer__grid">
          <div>
            <SectionLink id="hero" home={home} className="brand" aria-label="n.abl home"><Logo size={22} /></SectionLink>
            <p className="footer__tag">
              AI, built into your business. For start-up sales teams, and for
              hospitality.
            </p>
            {/* The Innovation · Automation · Optimisation strapline was taken
                off the site in 2026-12: three abstract nouns that told a
                visitor nothing (business/03-website/changelog.md). */}
          </div>

          <div>
            <h4 className="footer__head">Company</h4>
            <div className="footer__list">
              <SectionLink id="what-we-do" home={home}>What We Do</SectionLink>
              <SectionLink id="pricing" home={home}>Pricing</SectionLink>
              <Link to="/services">Other Services</Link>
              <Link to="/insights">Articles</Link>
              <SectionLink id="about" home={home}>About</SectionLink>
              <a href="mailto:hello@nabl.agency">hello@nabl.agency</a>
            </div>
          </div>

          <div>
            <h4 className="footer__head">Legal</h4>
            <div className="footer__list">
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
              <Link to="/cookies">Cookie Policy</Link>
              <Link to="/portal">Client Portal</Link>
            </div>
          </div>
        </div>

        <div className="footer__base">
          <span>
            © {new Date().getFullYear()} n
            <Link to="/crm" className="footer__teamdot" aria-label="Team access">.</Link>
            abl. All rights reserved.
          </span>
          <span>Nottinghamshire and Warwickshire, UK.</span>
        </div>
      </div>

      <Link to="/crm" className="footer__square" aria-label="Team" tabIndex={-1} />
    </footer>
  )
}
