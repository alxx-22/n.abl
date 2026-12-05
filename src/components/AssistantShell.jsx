import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import AssistantMark from './AssistantMark.jsx'
import { prefersReducedMotion } from './ui/index.jsx'

/* ============================================================
   THE ASSISTANT'S SHELL: the launcher, and the window it becomes (2026-12)

   Shared by the site's assistant and the portal's. They bring the
   conversation; this owns everything around it.

   The launcher does not open a panel above itself. It becomes the panel.
   On a click the pill grows into the window from the corner it sits in: the
   window is drawn at full size and its clip is animated from the pill's
   exact outline to its own, so the shape morphs and never jumps. The words
   inside wait until the shape has nearly landed, then rise in. Closing runs
   it backwards: the words go first, then the window folds back into the
   pill, and the pill is where it was. There is one thing on screen at a
   time, never a window with a "Close" button parked under it.

   Ways out: the × in the header, Esc, and on a phone a tap on the dimmed
   page behind. Focus goes to the question box on opening and back to the
   launcher on closing, so a keyboard user is never left stranded.

   No glows, no travelling light, no live dot. While an answer is being
   written, the amber full stop in the header blinks like a text cursor,
   and so does the one where the reply will appear (components.css, THE
   ASSISTANT). Under reduced motion it opens and closes at once.
   ============================================================ */
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_IN = 'cubic-bezier(0.55, 0, 0.75, 0.2)'
const RADIUS = 18

export default function AssistantShell({ id, label, title, sub, busy = false, wide = false, children }) {
  /* closed → opening → open → closing → closed */
  const [stage, setStage] = useState('closed')
  const pill = useRef(null)
  const panel = useRef(null)
  const inner = useRef(null)
  const mounted = stage !== 'closed'

  /* The pill's outline, as an inset of the window: both sit in the same
     corner, so this is the window cut down to exactly the pill. */
  const pillClip = () => {
    const p = pill.current.getBoundingClientRect()
    const q = panel.current.getBoundingClientRect()
    return `inset(${p.top - q.top}px ${q.right - p.right}px ${q.bottom - p.bottom}px ${p.left - q.left}px round ${p.height / 2}px)`
  }
  const full = `inset(0px 0px 0px 0px round ${RADIUS}px)`

  function open() {
    if (stage !== 'closed') return
    setStage('opening')
  }
  function close() {
    if (stage !== 'open' && stage !== 'opening') return
    if (prefersReducedMotion() || !panel.current) { setStage('closed'); return }
    setStage('closing')
  }

  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    if (stage === 'opening') {
      const done = () => {
        el.style.clipPath = 'none'
        setStage('open')
        el.querySelector('textarea')?.focus()
      }
      if (prefersReducedMotion()) { done(); return }
      el.animate([{ clipPath: pillClip() }, { clipPath: full }], { duration: 460, easing: EASE })
        .finished.then(done, done)
      inner.current?.animate(
        [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
        { duration: 260, delay: 230, easing: EASE, fill: 'backwards' },
      )
    }
    if (stage === 'closing') {
      const done = () => { setStage('closed'); requestAnimationFrame(() => pill.current?.focus()) }
      const words = inner.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'linear', fill: 'forwards' })
      el.animate([{ clipPath: full }, { clipPath: pillClip() }], { duration: 340, delay: 70, easing: EASE_IN, fill: 'forwards' })
        .finished.then(done, done)
      return () => words?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  useEffect(() => {
    if (!mounted) return
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, stage])

  return (
    <>
      <button
        ref={pill}
        type="button"
        className={`ask-pill ${mounted ? 'ask-pill--away' : ''}`}
        aria-expanded={mounted}
        aria-controls={id}
        onClick={open}
        tabIndex={mounted ? -1 : 0}
      >
        <AssistantMark />
        <span className="ask-pill__label">{label}</span>
      </button>

      {mounted && (
        <>
          <div className={`ask-scrim ${stage === 'closing' ? 'ask-scrim--out' : ''}`} onClick={close} aria-hidden="true" />
          <div
            ref={panel}
            id={id}
            className={`ask-panel ${wide ? 'ask-panel--wide' : ''} ${stage === 'open' ? 'ask-panel--settled' : ''} ${busy ? 'ask-panel--busy' : ''}`}
            role="dialog"
            aria-label={title}
          >
            <div ref={inner} className="ask-panel__inner">
              <header className="ask-head">
                <AssistantMark />
                <div className="ask-head__text">
                  <p className="ask-head__title">{title}</p>
                  {sub && <p className="ask-head__sub">{busy ? 'Writing an answer…' : sub}</p>}
                </div>
                <button type="button" className="ask-head__close" onClick={close} aria-label="Close">
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </header>
              {children(close)}
            </div>
          </div>
        </>
      )}
    </>
  )
}
