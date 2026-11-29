import { useId } from 'react'

/* The assistant's mark, on the launcher of the site and of the portal.

   n.abl's own mark on its favicon tile: the n and the amber square full stop,
   drawn exactly as public/favicon.svg draws them, the one form of the mark
   made to work below 32px (brand guidelines 2.6). Beside it sits the brand's
   one round dot, in ice, which is how the brand marks AI at work (3.2). So
   the launcher says who you are asking, and that it is live.

   It replaces a glass sphere holding the three lights, which read as a
   marble. Before that it was a flat amber sparkle, which said "AI" in
   anyone's colours.

   The mark itself never moves or changes (2.7). Its one permitted glow, the
   soft bloom on the full stop, rises under the pointer. The dot is the part
   that moves: it pulses twice as the launcher arrives, then holds steady, and
   pulses for as long as an answer is being written (components.css, THE
   ASSISTANT'S MARK). */
export default function AssistantMark() {
  // useId keeps the filter's id unique if two marks ever share a page; its colons are dropped for url()
  const bloom = `mark-bloom-${useId().replace(/:/g, '')}`
  return (
    <>
      <span className="mark-tile" aria-hidden="true">
        <svg viewBox="0 0 100 100" focusable="false">
          <defs>
            <filter id={bloom} x="-1" y="-1" width="3" height="3">
              <feGaussianBlur stdDeviation="3.2" />
            </filter>
          </defs>
          <g transform="translate(2 3) scale(0.86)">
            <path className="mark-tile__n" d="M24.5 82 L24.5 48 A20 20 0 0 1 64.5 48 L64.5 82" />
            <rect className="mark-tile__bloom" x="78" y="69" width="13" height="13" filter={`url(#${bloom})`} />
            <rect className="mark-tile__dot" x="78" y="69" width="13" height="13" />
          </g>
        </svg>
      </span>
      <i className="mark-live" aria-hidden="true" />
    </>
  )
}
