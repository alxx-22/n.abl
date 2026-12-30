/* Every moment in the film, in beats of the music. Change BPM and the whole film moves with it. sound.py reads this file too. */
export const BPM = 120, BT = 60 / BPM, FPS = 60, OFF = 0
const B = { open: 0, what: 1, can: 1.4, actually: 2, do: 2.5, for: 3.2, your: 3.5, business: 4,
  find: 8, look: 9.2, found: 10.9, fit: 11.8,             // the tune comes in here
  hello: 14, type: 14.3, typed: 17.3, send: 18, reply: 19,
  keen: 22, climb: 22.4, top: 25.4,
  book: 28.4, drop: 29.4, booked: 30.3,
  call: 34, say: 35, hint: 38,
  follow: 42, mon: 44, wed: 46,
  crm: 50, lift: 51.3, won: 53,
  back: 56, ask: 57.6, warm: 60.5,
  board: 64, one: 65, all: 68.4, flip: 71.1, logo: 72, url: 74, end: 79 }
export const T = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, OFF + v * BT])), LEN = T.end
