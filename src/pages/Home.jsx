import { useEffect, useState } from 'react'
import Nav from '../components/layout/Nav.jsx'
import Footer from '../components/layout/Footer.jsx'
import { useReducedMotion } from '../components/ui/index.jsx'
import DiscoveryModal from '../components/DiscoveryModal.jsx'
import SiteAssistant from '../components/SiteAssistant.jsx'
import { JourneyRail } from '../components/Journey.jsx'
import LitGround from '../components/LitGround.jsx'
import Opening, { useOpening, LIGHT_AT } from '../components/Opening.jsx'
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

import '../styles/home.css'
import '../styles/products.css'

/* ============================================================
   PAGE

   Every section lives in src/components/sections/, one file each,
   so the order of the page is legible from this list alone and a
   reorder is a readable diff rather than a rewrite. The copy for
   each section sits with the markup that renders it.
   ============================================================ */
export default function Home() {
  useSmoothScroll()
  const { opening, shown } = useOpening(useReducedMotion())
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
    <div className={`lit ${opening ? 'lit--opening' : ''}`}>
      {/* The light behind the page, and its grain. It follows the story
          section by section; see components/ground/story.js. */}
      <LitGround opening={opening ? Math.max(0.01, LIGHT_AT - shown / 1000) : 0} />
      {opening && <Opening shown={shown} />}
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
