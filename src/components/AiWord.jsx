/* ============================================================
   "AI", drawn rather than set (2026-12): the homepage headline and the
   call deck's cover.

   The A is one leaf-shaped stroke, the curve of the logo, and the
   four-point spark is its crossbar, so nothing sits outside the letters.
   The word itself stays in the page as text, for search and screen
   readers. Styles: .ai-word in home.css.
   ============================================================ */
export default function AiWord() {
  return (
    <span className="ai-word">
      <span className="sr-only">AI</span>
      <svg viewBox="0 0 113 100" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="ai-light" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="125" y2="0">
            <stop offset="0" /><stop offset=".55" /><stop offset="1" />
          </linearGradient>
        </defs>
        <path className="ai-word__l" d="M7 93C7 45 30 10 77 7V93M106 7V93" />
        <g transform="translate(47 67) scale(1.95)"><path className="ai-word__s" d="M0 -10C1 -2.5 2.5 -1 10 0C2.5 1 1 2.5 0 10C-1 2.5 -2.5 1 -10 0C-2.5 -1 -1 -2.5 0 -10Z" /></g>
      </svg>
    </span>
  )
}
