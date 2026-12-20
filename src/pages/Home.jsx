import { useEffect, useState } from 'react'
import Nav from '../components/layout/Nav.jsx'
import Footer from '../components/layout/Footer.jsx'
import { prefersReducedMotion } from '../components/ui/index.jsx'
import DiscoveryModal from '../components/DiscoveryModal.jsx'
import SiteAssistant from '../components/SiteAssistant.jsx'
import { JourneyRail } from '../components/Journey.jsx'
import LitGround from '../components/LitGround.jsx'
import { useSmoothScroll } from '../components/SmoothScroll.jsx'
import { track, observeDepth } from '../lib/analytics.js'

import Hero from '../components/sections/Hero.jsx'
import Products from '../components/sections/Products.jsx'
import Process from '../components/sections/Process.jsx'
import Examples from '../components/sections/Examples.jsx'
import Pricing from '../components/sections/Pricing.jsx'
import OtherServices from '../components/sections/OtherServices.jsx'
import About from '../components/sections/About.jsx'
import Contact from '../components/sections/Contact.jsx'
import LatestArticles from '../components/sections/LatestArticles.jsx'

import '../styles/home.css'
import '../styles/products.css'
/* the latest articles here, and the article pages the Worker serves
   before any script runs: one stylesheet for both (insights.css) */
import '../styles/insights.css'

/* ============================================================
   INTRO — the blind lifts to reveal the page
   ============================================================ */
function Intro() {
  const [lift, setLift] = useState(false)
  const [gone, setGone] = useState(prefersReducedMotion())
  useEffect(() => {
    if (prefersReducedMotion()) return
    const t1 = setTimeout(() => setLift(true), 620)
    const t2 = setTimeout(() => setGone(true), 1050)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])
  if (gone) return null
  return (
    <div className={`intro ${lift ? 'intro--lift' : ''}`} aria-hidden="true">
      {/* The same drawn paths as the logo and favicon — the opening frame of
          the site must not show a different letterform from the one in the
          nav it reveals. */}
      <svg className="intro__mark" viewBox="0 0 104 100" width="1" height="1">
        <path
          className="intro__n"
          d="M24.5 82 L24.5 48 A20 20 0 0 1 64.5 48 L64.5 82"
          fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="butt"
        />
        <rect className="intro__sq" x="78" y="69" width="13" height="13" />
      </svg>
    </div>
  )
}

/* ============================================================
   PAGE

   Every section lives in src/components/sections/, one file each,
   so the order of the page is legible from this list alone and a
   reorder is a readable diff rather than a rewrite. The copy for
   each section sits with the markup that renders it.
   ============================================================ */
export default function Home() {
  useSmoothScroll()
  const [modalOpen, setModalOpen] = useState(false)
  const [prefill, setPrefill] = useState('')

  // Which CTA opened the modal is the thing worth knowing, so the
  // event name is passed in by the caller rather than inferred here.
  const book = (source) => {
    track(source)
    track('form_open')
    setModalOpen(true)
  }

  // Deepest section reached, sent once when the visitor leaves.
  useEffect(() => observeDepth(), [])

  // Coming back from another page, the tab should say this page again.
  useEffect(() => { document.title = 'n.abl — AI implementation for start-up sales teams' }, [])

  return (
    <div className="lit">
      {/* The light behind the page, and its grain. It follows the story
          section by section; see components/ground/story.js. */}
      <LitGround />
      <Intro />
      <Nav />

      <JourneyRail />

      <main>
        <Hero onBook={() => book('cta_primary')} />
        <Products />
        {/* who builds it, and the proof, before the five steps of how */}
        <About />
        <Process />
        <Examples />
        <Pricing />
        <OtherServices />
        {/* nothing until there is an article (LatestArticles.jsx) */}
        <LatestArticles />
        <Contact onBook={() => book('cta_final')} />
      </main>

      <Footer />
      <DiscoveryModal open={modalOpen} onClose={() => setModalOpen(false)} prefill={prefill} />

      {/* The assistant does not submit anything. It hands the visitor to the
          form above with what they said filled in, and they press send. */}
      <SiteAssistant onHandoff={(enquiry) => { setPrefill(enquiry); setModalOpen(true) }} />
    </div>
  )
}
