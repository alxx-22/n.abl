/* The assistant's mark, on the launcher of the site and of the portal (2026-12).

   A speech bubble drawn in the site's line (cream, rounded, the weight of its
   other icons), with n.abl's amber square full stop inside it: a question,
   and n.abl's answer to it. It says what the button does and whose it is,
   with nothing borrowed from anyone else's idea of "AI".

   There is no glow and no live dot. The earlier launcher carried the favicon
   tile and a pulsing ice dot meant to say "live"; it read as decoration. Here
   the one thing that moves is the full stop: while an answer is being
   written it blinks like a text cursor (components.css, THE ASSISTANT'S
   MARK), and it holds still under reduced motion. */
export default function AssistantMark() {
  return (
    <span className="amark" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path className="amark__bubble" d="M8 4h8a5 5 0 0 1 5 5v3a5 5 0 0 1-5 5h-6l-4 3.5v-4.3A5 5 0 0 1 3 12V9a5 5 0 0 1 5-5z" />
        <rect className="amark__stop" x="14.6" y="11.2" width="3" height="3" />
      </svg>
    </span>
  )
}
