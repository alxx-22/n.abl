/* ============================================================
   THE PRODUCT ICONS, and the marks on their figures (2026-12)

   Drawn in the same hand as the assistant's mark (AssistantMark.jsx): a
   24-unit box, a 1.5 cream line with round ends, and n.abl's amber square
   full stop placed where the work happens (the end of the headset's mic,
   the card moving down the pipeline, the line being read). One family, so
   eight products read as one company's, not a stock icon set.

   They are pictures of the words beside them, so they are hidden from a
   screen reader. Colours are set in products.css (.picon).
   ============================================================ */
const STOP = 2.8

function Stop({ x, y }) {
  return <rect className="picon__stop" x={x} y={y} width={STOP} height={STOP} />
}

const PRODUCT = {
  /* a headset: the call, heard live */
  copilot: (
    <>
      <path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2" />
      <path d="M4.5 13.5h2.5v5.5H6a1.5 1.5 0 0 1-1.5-1.5zM19.5 13.5H17v5.5h1a1.5 1.5 0 0 0 1.5-1.5z" />
      <path d="M17.5 19.5c-.6 1.3-2.2 2-4.2 2" />
      <Stop x={10.4} y={20.1} />
    </>
  ),
  /* a pipeline: three stages, a card moving through them */
  crm: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="9.5" y="4" width="5" height="12" rx="1.5" />
      <rect x="16" y="4" width="5" height="8" rx="1.5" />
      <Stop x={17.1} y={15.2} />
    </>
  ),
  /* an in-tray, cleared */
  office: (
    <>
      <path d="M3 13.5 5.4 6a2 2 0 0 1 1.9-1.4h9.4A2 2 0 0 1 18.6 6L21 13.5V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5" />
      <Stop x={10.6} y={8.2} />
    </>
  ),
  /* the phone, answered */
  voice: (
    <>
      <path d="M6.2 3.5h2.6l1.8 4.6-2.2 1.4a11 11 0 0 0 6.1 6.1l1.4-2.2 4.6 1.8v2.6a2 2 0 0 1-2 2A16.5 16.5 0 0 1 4.2 5.5a2 2 0 0 1 2-2z" />
      <Stop x={15.2} y={4.2} />
    </>
  ),
  /* two messages, one answering the other */
  chat: (
    <>
      <path d="M4 4.5h9.5a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H8.5l-3 2.5V14H4a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" />
      <path d="M18 8.5h2a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2h-1v2.5L16 18h-4a2 2 0 0 1-2-1.6" />
      <Stop x={9.6} y={7.8} />
    </>
  ),
  /* a page, its fields read off */
  documents: (
    <>
      <path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v5h5M8 12.5h8M8 16.5h4" />
      <Stop x={13.6} y={15.1} />
    </>
  ),
  /* a lens over your own words */
  knowledge: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.3 15.3 5.2 5.2" />
      <Stop x={9.1} y={9.1} />
    </>
  ),
  /* settings turned to your way of working */
  bespoke: (
    <>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
      <circle cx="8" cy="6.5" r="2" className="picon__knob" />
      <circle cx="15.5" cy="12" r="2" className="picon__knob" />
      <rect className="picon__stop" x="9.1" y="16.1" width="2.8" height="2.8" />
    </>
  ),
}

const STAT = {
  /* time lost: a clock */
  time: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  /* money: a note with its coin */
  money: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  /* one in three: three squares, one of them lit */
  ratio: (
    <>
      <rect x="2.5" y="8.5" width="6" height="7" rx="1.2" className="picon__fill" />
      <rect x="9" y="8.5" width="6" height="7" rx="1.2" />
      <rect x="15.5" y="8.5" width="6" height="7" rx="1.2" />
    </>
  ),
}

export function ProductIcon({ name }) {
  return (
    <span className="picon" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">{PRODUCT[name]}</svg>
    </span>
  )
}

export function StatIcon({ kind }) {
  return (
    <span className={`sicon sicon--${kind}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">{STAT[kind]}</svg>
    </span>
  )
}

/* the tick on the one line that stays: what you keep control of */
export function KeepIcon() {
  return (
    <span className="kicon" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </span>
  )
}
