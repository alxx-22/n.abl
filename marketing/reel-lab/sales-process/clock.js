/* When everything happens, in beats. The picture and the sound both read this. The record runs at 105.5 beats a minute. */
export const BPM = 105.5, BT = 60 / BPM, FPS = 60
const B = {
  open: 0, for: 1.5, sales: 3, dive: 5,
  find: 6, look: 7, found: 8.6, fit: 9.9,                   // the first drop
  hello: 12, type: 12.4, typed: 14.9, send: 15.5, reply: 16.25,
  keen: 18, climb: 18.6, top: 21,
  book: 24, drop: 25, booked: 26,
  call: 30, say: 30.8, hint: 34,                            // the record leaves a gap here
  follow: 38, mon: 39.75, wed: 41.5,
  crm: 44, lift: 45.2, won: 47,
  back: 50, ask: 51.25, think: 52.9, warm: 54,              // the record goes quiet, then the second drop
  steps: 58, any1: 59, any2: 60, any3: 61, every: 62,
  logo: 66, url: 68, end: 72 }
export const T = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v * BT])), LEN = T.end
